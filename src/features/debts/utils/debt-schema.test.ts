import * as v from "valibot";
import { describe, expect, test } from "vitest";

import {
	computeDebtPaymentTotal,
	debtPaymentSchema,
	debtSchema,
	parseRatePercentToBps,
	simulationSchema,
} from "./debt-schema";
import type {
	DebtFormValues,
	DebtPaymentFormValues,
	SimulationFormValues,
} from "./types";

const VALID_DEBT: DebtFormValues = {
	name: "Crédito libre inversión",
	creditor: "Bancolombia",
	type: "PERSONAL_LOAN",
	currency: "COP",
	initialPrincipal: "5.000.000",
	annualRatePercent: "19,4",
	interestMethod: "FRENCH",
	installmentAmount: "250.000",
	frequency: "MONTHLY",
	totalInstallments: "36",
	startDate: "2026-01-01",
	nextDueDate: "2026-02-01",
	notes: "Consumo",
};

const VALID_PAYMENT: DebtPaymentFormValues = {
	sourceAccountId: "acc_1",
	principalAmount: "200.000",
	interestAmount: "40.000",
	insuranceAmount: "10.000",
	feesAmount: "0",
	occurredAt: "2026-03-01",
	notes: "",
};

const VALID_SIMULATION: SimulationFormValues = {
	strategy: "REDUCE_TERM",
	oneTimeExtraAmount: "0",
	recurringExtraAmount: "150.000",
	applyAtInstallment: "3",
};

function issues(
	schema: v.GenericSchema,
	values: unknown,
): Record<string, string> {
	const result = v.safeParse(schema, values);

	if (result.success) {
		return {};
	}

	const messages: Record<string, string> = {};

	for (const issue of result.issues) {
		const path = v.getDotPath(issue);
		const field = path?.replace(/^\./, "").split(".")[0];
		if (field && !(field in messages)) {
			messages[field] = issue.message;
		}
	}

	return messages;
}

describe("parseRatePercentToBps", () => {
	test("convierte porcentajes con coma o punto a puntos básicos enteros", () => {
		expect(parseRatePercentToBps("19,4")).toBe(1940);
		expect(parseRatePercentToBps("19.4")).toBe(1940);
		expect(parseRatePercentToBps("19")).toBe(1900);
		expect(parseRatePercentToBps("19,45")).toBe(1945);
		expect(parseRatePercentToBps("0")).toBe(0);
		expect(parseRatePercentToBps("500")).toBe(50000);
	});

	test("rechaza formatos vacíos, negativos o con más de dos decimales", () => {
		for (const raw of ["", "abc", "-1", "19,456", "19,4,5", "1.000"]) {
			expect(parseRatePercentToBps(raw)).toBeNull();
		}
	});
});

describe("debtSchema con datos válidos", () => {
	test("acepta una deuda completa y recorta el texto", () => {
		expect(issues(debtSchema, VALID_DEBT)).toEqual({});

		const result = v.safeParse(debtSchema, {
			...VALID_DEBT,
			name: "  Crédito  ",
			creditor: "  Bancolombia  ",
			notes: "  Consumo  ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.name).toBe("Crédito");
		expect(result.output.creditor).toBe("Bancolombia");
		expect(result.output.notes).toBe("Consumo");
	});

	test("acepta campos opcionales vacíos o ausentes", () => {
		expect(
			issues(debtSchema, {
				...VALID_DEBT,
				currency: "",
				installmentAmount: "",
				nextDueDate: "",
				notes: "",
			}),
		).toEqual({});
		expect(
			issues(debtSchema, {
				...VALID_DEBT,
				currency: undefined,
				installmentAmount: undefined,
				nextDueDate: undefined,
				notes: undefined,
			}),
		).toEqual({});
	});

	test("acepta tasa con coma, punto y extremos 0 y 500", () => {
		for (const annualRatePercent of ["0", "19,4", "19.4", "500", "500,00"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, annualRatePercent })).toEqual(
				{},
			);
		}
	});
});

describe("debtSchema · campos obligatorios y rangos", () => {
	test("exige nombre y acreedor entre 2 y 80 caracteres", () => {
		expect(issues(debtSchema, { ...VALID_DEBT, name: "" })).toEqual({
			name: "Escribe el nombre de la deuda.",
		});
		expect(issues(debtSchema, { ...VALID_DEBT, name: "A" })).toEqual({
			name: "El nombre de la deuda debe tener al menos 2 caracteres.",
		});
		expect(issues(debtSchema, { ...VALID_DEBT, name: "x".repeat(81) })).toEqual(
			{
				name: "El nombre de la deuda no puede superar los 80 caracteres.",
			},
		);
		expect(issues(debtSchema, { ...VALID_DEBT, creditor: "" })).toEqual({
			creditor: "Escribe el acreedor de la deuda.",
		});
		expect(issues(debtSchema, { ...VALID_DEBT, creditor: "A" })).toEqual({
			creditor: "El acreedor debe tener al menos 2 caracteres.",
		});
		expect(
			issues(debtSchema, { ...VALID_DEBT, creditor: "x".repeat(81) }),
		).toEqual({
			creditor: "El acreedor no puede superar los 80 caracteres.",
		});
	});

	test("rechaza tipo, método de interés y frecuencia inválidos", () => {
		expect(issues(debtSchema, { ...VALID_DEBT, type: "MORTGAGE" })).toEqual({
			type: "Selecciona un tipo de deuda.",
		});
		expect(
			issues(debtSchema, { ...VALID_DEBT, interestMethod: "FLAT" }),
		).toEqual({
			interestMethod: "Selecciona un método de interés válido.",
		});
		expect(issues(debtSchema, { ...VALID_DEBT, frequency: "ANNUAL" })).toEqual({
			frequency: "Selecciona una frecuencia válida.",
		});
	});

	test("valida la moneda opcional con ISO de tres letras", () => {
		expect(issues(debtSchema, { ...VALID_DEBT, currency: "USD" })).toEqual({});
		for (const currency of ["cop", "US", "USDT", "1CO"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, currency })).toEqual({
				currency: "Escribe una moneda válida de 3 letras, por ejemplo COP.",
			});
		}
	});

	test("exige capital inicial entero positivo", () => {
		const formatMessage =
			"Escribe el capital inicial como un número entero, por ejemplo 5.000.000.";
		for (const initialPrincipal of ["", "abc", "10,50"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, initialPrincipal })).toEqual({
				initialPrincipal: formatMessage,
			});
		}
		for (const initialPrincipal of ["0", "-100"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, initialPrincipal })).toEqual({
				initialPrincipal:
					"El capital inicial debe ser un número entero mayor que cero.",
			});
		}
	});

	test("valida la tasa anual entre 0 y 500 con coma o punto", () => {
		const formatMessage =
			"Escribe la tasa anual como un número, por ejemplo 19,4.";
		for (const annualRatePercent of ["", "abc", "19,456"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, annualRatePercent })).toEqual({
				annualRatePercent: formatMessage,
			});
		}
		for (const annualRatePercent of ["501", "999,99"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, annualRatePercent })).toEqual({
				annualRatePercent: "La tasa anual debe estar entre 0 y 500 %.",
			});
		}
	});

	test("con ZERO_INTEREST la tasa debe ser 0", () => {
		expect(
			issues(debtSchema, {
				...VALID_DEBT,
				interestMethod: "ZERO_INTEREST",
				annualRatePercent: "0",
			}),
		).toEqual({});
		expect(
			issues(debtSchema, {
				...VALID_DEBT,
				interestMethod: "ZERO_INTEREST",
				annualRatePercent: "19,4",
			}),
		).toEqual({
			annualRatePercent: "Con el método sin interés la tasa anual debe ser 0.",
		});
	});

	test("la cuota es opcional pero, si existe, debe ser entera positiva", () => {
		expect(
			issues(debtSchema, { ...VALID_DEBT, installmentAmount: "" }),
		).toEqual({});
		expect(
			issues(debtSchema, { ...VALID_DEBT, installmentAmount: "1" }),
		).toEqual({});
		expect(
			issues(debtSchema, { ...VALID_DEBT, installmentAmount: "abc" }),
		).toEqual({
			installmentAmount:
				"Escribe la cuota mensual como un número entero, por ejemplo 250.000.",
		});
		for (const installmentAmount of ["0", "-1"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, installmentAmount })).toEqual({
				installmentAmount: "La cuota debe ser un número entero mayor que cero.",
			});
		}
	});

	test("limita el número de cuotas a 1..600", () => {
		for (const totalInstallments of ["1", "36", "600"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, totalInstallments })).toEqual(
				{},
			);
		}
		const message =
			"Escribe el número de cuotas como un número entero entre 1 y 600.";
		for (const totalInstallments of ["", "abc", "0", "601", "36,5"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, totalInstallments })).toEqual({
				totalInstallments: message,
			});
		}
	});

	test("exige fecha de inicio válida y valida el vencimiento opcional", () => {
		for (const startDate of ["", "01/01/2026", "2026-02-31"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, startDate })).toEqual({
				startDate: "Escribe una fecha de inicio válida.",
			});
		}
		for (const nextDueDate of ["01/02/2026", "2026-02-31"]) {
			expect(issues(debtSchema, { ...VALID_DEBT, nextDueDate })).toEqual({
				nextDueDate: "Escribe una fecha de vencimiento válida.",
			});
		}
		expect(issues(debtSchema, { ...VALID_DEBT, nextDueDate: "" })).toEqual({});
	});
});

describe("debtPaymentSchema", () => {
	test("acepta un pago con desglose positivo y calcula el total", () => {
		expect(issues(debtPaymentSchema, VALID_PAYMENT)).toEqual({});
		expect(
			computeDebtPaymentTotal({
				principalAmount: "200.000",
				interestAmount: "40.000",
				insuranceAmount: "10.000",
				feesAmount: "0",
			}),
		).toBe(250000);
	});

	test("rechaza un desglose cuyo total es cero", () => {
		expect(
			issues(debtPaymentSchema, {
				...VALID_PAYMENT,
				principalAmount: "0",
				interestAmount: "0",
				insuranceAmount: "0",
				feesAmount: "0",
			}),
		).toEqual({
			principalAmount:
				"El desglose del pago debe sumar un total mayor que cero.",
		});
	});

	test("exige cuenta de origen y fecha de pago válida", () => {
		expect(
			issues(debtPaymentSchema, { ...VALID_PAYMENT, sourceAccountId: "  " }),
		).toEqual({
			sourceAccountId: "Selecciona una cuenta de origen.",
		});
		for (const occurredAt of ["", "01/03/2026", "2026-02-31"]) {
			expect(
				issues(debtPaymentSchema, { ...VALID_PAYMENT, occurredAt }),
			).toEqual({
				occurredAt: "Escribe una fecha de pago válida.",
			});
		}
	});

	test("rechaza montos negativos, decimales o no numéricos por campo", () => {
		const cases: Array<[keyof DebtPaymentFormValues, string, string]> = [
			[
				"principalAmount",
				"Escribe el capital como un número entero mayor o igual a cero.",
				"abc",
			],
			[
				"interestAmount",
				"Escribe el interés como un número entero mayor o igual a cero.",
				"-1",
			],
			[
				"insuranceAmount",
				"Escribe el seguro como un número entero mayor o igual a cero.",
				"10,5",
			],
			[
				"feesAmount",
				"Escribe las comisiones como un número entero mayor o igual a cero.",
				"-10",
			],
		];

		for (const [field, message, value] of cases) {
			expect(
				issues(debtPaymentSchema, { ...VALID_PAYMENT, [field]: value }),
			).toEqual({ [field]: message });
		}
	});

	test("permite notas vacías y recorta las escritas", () => {
		const result = v.safeParse(debtPaymentSchema, {
			...VALID_PAYMENT,
			notes: "  cuota 3  ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.notes).toBe("cuota 3");
	});
});

describe("simulationSchema", () => {
	test("acepta abono único o recurrente con al menos uno mayor que cero", () => {
		expect(issues(simulationSchema, VALID_SIMULATION)).toEqual({});
		expect(
			issues(simulationSchema, {
				...VALID_SIMULATION,
				oneTimeExtraAmount: "50.000",
				recurringExtraAmount: "0",
			}),
		).toEqual({});
		expect(
			issues(simulationSchema, {
				...VALID_SIMULATION,
				oneTimeExtraAmount: "50.000",
				recurringExtraAmount: "150.000",
			}),
		).toEqual({});
	});

	test("rechaza que ambos abonos sean cero", () => {
		expect(
			issues(simulationSchema, {
				...VALID_SIMULATION,
				oneTimeExtraAmount: "0",
				recurringExtraAmount: "0",
			}),
		).toEqual({
			oneTimeExtraAmount:
				"Debes indicar al menos un abono extra mayor que cero.",
		});
	});

	test("valida montos enteros no negativos", () => {
		expect(
			issues(simulationSchema, {
				...VALID_SIMULATION,
				oneTimeExtraAmount: "-1",
			}),
		).toEqual({
			oneTimeExtraAmount:
				"Escribe el abono extra único como un número entero mayor o igual a cero.",
		});
		expect(
			issues(simulationSchema, {
				...VALID_SIMULATION,
				recurringExtraAmount: "abc",
			}),
		).toEqual({
			recurringExtraAmount:
				"Escribe el abono extra mensual como un número entero mayor o igual a cero.",
		});
	});

	test("valida cuota de aplicación entre 1 y 600 y estrategia", () => {
		for (const applyAtInstallment of ["1", "600"]) {
			expect(
				issues(simulationSchema, {
					...VALID_SIMULATION,
					applyAtInstallment,
				}),
			).toEqual({});
		}
		for (const applyAtInstallment of ["0", "601", "abc"]) {
			expect(
				issues(simulationSchema, {
					...VALID_SIMULATION,
					applyAtInstallment,
				}),
			).toEqual({
				applyAtInstallment:
					"La cuota de aplicación debe ser un número entero entre 1 y 600.",
			});
		}
		expect(
			issues(simulationSchema, {
				...VALID_SIMULATION,
				strategy: "REFINANCE",
			}),
		).toEqual({
			strategy: "Selecciona una estrategia de simulación.",
		});
	});
});
