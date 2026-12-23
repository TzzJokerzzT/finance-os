import * as v from "valibot";
import { describe, expect, test } from "vitest";

import {
	adjustmentSchema,
	reverseTransactionSchema,
	transactionSchema,
} from "./transaction-schema";
import type {
	AdjustmentFormValues,
	ReverseTransactionFormValues,
	TransactionFormValues,
} from "./types";

const VALID: TransactionFormValues = {
	type: "EXPENSE",
	accountId: "acc_1",
	destinationAccountId: "",
	categoryId: "cat_1",
	amount: "1.500.000",
	occurredAt: "2024-12-31",
	description: "Compra de mercado",
	notes: "",
};

const VALID_TRANSFER: TransactionFormValues = {
	type: "TRANSFER",
	accountId: "acc_1",
	destinationAccountId: "acc_2",
	categoryId: "",
	amount: "250.000",
	occurredAt: "2024-12-31",
	description: "Traslado a ahorro",
	notes: "",
};

const VALID_ADJUSTMENT: AdjustmentFormValues = {
	accountId: "acc_1",
	targetBalance: "-1.500.000",
	reason: "Conciliación de efectivo",
	occurredAt: "2024-12-31",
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

describe("transactionSchema con datos válidos", () => {
	test("acepta ingreso, gasto y transferencia", () => {
		expect(issues(transactionSchema, VALID)).toEqual({});
		expect(issues(transactionSchema, { ...VALID, type: "INCOME" })).toEqual({});
		expect(issues(transactionSchema, VALID_TRANSFER)).toEqual({});
	});

	test("recorta texto y descarta espacios en la descripción", () => {
		const result = v.safeParse(transactionSchema, {
			...VALID,
			accountId: "  acc_1  ",
			categoryId: "  cat_1  ",
			description: "  Compra de mercado  ",
			notes: "  sin factura  ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.accountId).toBe("acc_1");
		expect(result.output.categoryId).toBe("cat_1");
		expect(result.output.description).toBe("Compra de mercado");
		expect(result.output.notes).toBe("sin factura");
	});

	test("rechaza un tipo que no se registra con este formulario", () => {
		expect(issues(transactionSchema, { ...VALID, type: "ADJUSTMENT" })).toEqual(
			{ type: "Selecciona un tipo de movimiento." },
		);
	});
});

describe("transactionSchema · cuentas y categoría", () => {
	test("exige la cuenta de origen", () => {
		expect(issues(transactionSchema, { ...VALID, accountId: "" })).toEqual({
			accountId: "Selecciona una cuenta.",
		});
	});

	test("exige categoría en ingreso y gasto, pero no en transferencia", () => {
		const message = "Selecciona una categoría.";

		expect(issues(transactionSchema, { ...VALID, categoryId: "" })).toEqual({
			categoryId: message,
		});
		expect(
			issues(transactionSchema, {
				...VALID,
				type: "INCOME",
				categoryId: "",
			}),
		).toEqual({ categoryId: message });
		expect(
			issues(transactionSchema, { ...VALID_TRANSFER, categoryId: "" }),
		).toEqual({});
	});

	test("exige cuenta de destino en transferencia", () => {
		expect(
			issues(transactionSchema, {
				...VALID_TRANSFER,
				destinationAccountId: "",
			}),
		).toEqual({
			destinationAccountId: "Selecciona la cuenta de destino.",
		});
	});

	test("rechaza una transferencia con la misma cuenta de origen y destino", () => {
		expect(
			issues(transactionSchema, {
				...VALID_TRANSFER,
				destinationAccountId: "acc_1",
			}),
		).toEqual({
			destinationAccountId:
				"La cuenta de origen y la de destino no pueden ser la misma.",
		});
	});

	test("ignora la cuenta de destino cuando no es transferencia", () => {
		expect(
			issues(transactionSchema, {
				...VALID,
				destinationAccountId: "acc_2",
			}),
		).toEqual({});
	});
});

describe("transactionSchema · monto", () => {
	test("acepta enteros positivos con separadores de miles", () => {
		for (const amount of ["1", "1500000", "1.500.000", "999.999.999.999"]) {
			expect(issues(transactionSchema, { ...VALID, amount })).toEqual({});
		}
	});

	test("rechaza vacío, texto y decimales con un ejemplo accionable", () => {
		const message =
			"Escribe el monto como un número entero, por ejemplo 1.500.000.";

		for (const amount of ["", "   ", "abc", "12.50", "1.500,50"]) {
			expect(issues(transactionSchema, { ...VALID, amount })).toEqual({
				amount: message,
			});
		}
	});

	test("rechaza cero y cantidades negativas", () => {
		const message = "El monto debe ser un número entero mayor que cero.";

		for (const amount of ["0", "-1", "-1.500"]) {
			expect(issues(transactionSchema, { ...VALID, amount })).toEqual({
				amount: message,
			});
		}
	});

	test("rechaza importes fuera del rango permitido", () => {
		expect(
			issues(transactionSchema, { ...VALID, amount: "1.000.000.000.000" }),
		).toEqual({
			amount: "El monto no puede superar 999.999.999.999.",
		});
	});
});

describe("transactionSchema · fecha y descripción", () => {
	test("exige una fecha válida que no sea futura", () => {
		for (const occurredAt of ["", "31/12/2024", "2025-02-31", "2024-13-01"]) {
			expect(issues(transactionSchema, { ...VALID, occurredAt })).toEqual({
				occurredAt: "Escribe una fecha válida.",
			});
		}

		expect(
			issues(transactionSchema, { ...VALID, occurredAt: "2999-01-01" }),
		).toEqual({ occurredAt: "La fecha no puede ser futura." });
	});

	test("acepta la fecha de hoy y fechas pasadas", () => {
		const now = new Date();
		const today = [
			now.getFullYear(),
			String(now.getMonth() + 1).padStart(2, "0"),
			String(now.getDate()).padStart(2, "0"),
		].join("-");

		expect(issues(transactionSchema, { ...VALID, occurredAt: today })).toEqual(
			{},
		);
		expect(
			issues(transactionSchema, { ...VALID, occurredAt: "2020-01-15" }),
		).toEqual({});
	});

	test("exige descripción y limita su longitud a 240 caracteres", () => {
		expect(issues(transactionSchema, { ...VALID, description: "   " })).toEqual(
			{ description: "Escribe una descripción." },
		);
		expect(
			issues(transactionSchema, {
				...VALID,
				description: "a".repeat(240),
			}),
		).toEqual({});
		expect(
			issues(transactionSchema, {
				...VALID,
				description: "a".repeat(241),
			}),
		).toEqual({
			description: "La descripción no puede superar los 240 caracteres.",
		});
	});

	test("acumula todos los errores a la vez", () => {
		expect(
			issues(transactionSchema, {
				...VALID,
				accountId: "",
				categoryId: "",
				amount: "abc",
				occurredAt: "2999-01-01",
				description: "",
			}),
		).toEqual({
			accountId: "Selecciona una cuenta.",
			categoryId: "Selecciona una categoría.",
			amount: "Escribe el monto como un número entero, por ejemplo 1.500.000.",
			occurredAt: "La fecha no puede ser futura.",
			description: "Escribe una descripción.",
		});
	});
});

describe("adjustmentSchema", () => {
	test("acepta saldo objetivo negativo, cero o positivo y motivo válido", () => {
		expect(issues(adjustmentSchema, VALID_ADJUSTMENT)).toEqual({});

		for (const targetBalance of ["0", "1.500.000", "-500"]) {
			expect(
				issues(adjustmentSchema, {
					...VALID_ADJUSTMENT,
					targetBalance,
				}),
			).toEqual({});
		}
	});

	test("exige cuenta y saldo objetivo entero", () => {
		expect(
			issues(adjustmentSchema, { ...VALID_ADJUSTMENT, accountId: "" }),
		).toEqual({ accountId: "Selecciona una cuenta." });
		expect(
			issues(adjustmentSchema, {
				...VALID_ADJUSTMENT,
				targetBalance: "abc",
			}),
		).toEqual({
			targetBalance:
				"Escribe el saldo objetivo como un número entero, por ejemplo 1.500.000.",
		});
		expect(
			issues(adjustmentSchema, {
				...VALID_ADJUSTMENT,
				targetBalance: "1.000.000.000.000",
			}),
		).toEqual({
			targetBalance:
				"El saldo objetivo debe estar entre -999.999.999.999 y 999.999.999.999.",
		});
	});

	test("exige motivo de 2 a 240 caracteres", () => {
		expect(
			issues(adjustmentSchema, { ...VALID_ADJUSTMENT, reason: "" }),
		).toEqual({ reason: "Escribe el motivo del ajuste." });
		expect(
			issues(adjustmentSchema, { ...VALID_ADJUSTMENT, reason: "a" }),
		).toEqual({
			reason: "El motivo debe tener al menos 2 caracteres.",
		});
		expect(
			issues(adjustmentSchema, {
				...VALID_ADJUSTMENT,
				reason: "a".repeat(241),
			}),
		).toEqual({
			reason: "El motivo no puede superar los 240 caracteres.",
		});
	});

	test("la fecha es opcional pero válida y no futura", () => {
		expect(
			issues(adjustmentSchema, { ...VALID_ADJUSTMENT, occurredAt: "" }),
		).toEqual({});
		expect(
			issues(adjustmentSchema, {
				...VALID_ADJUSTMENT,
				occurredAt: "2025-02-31",
			}),
		).toEqual({ occurredAt: "Escribe una fecha válida." });
		expect(
			issues(adjustmentSchema, {
				...VALID_ADJUSTMENT,
				occurredAt: "2999-01-01",
			}),
		).toEqual({ occurredAt: "La fecha no puede ser futura." });
	});
});

describe("reverseTransactionSchema", () => {
	const VALID_REVERSE: ReverseTransactionFormValues = {
		reason: "Cargo duplicado",
	};

	test("acepta un motivo de 2 a 240 caracteres", () => {
		expect(issues(reverseTransactionSchema, VALID_REVERSE)).toEqual({});
		expect(
			issues(reverseTransactionSchema, { reason: "a".repeat(240) }),
		).toEqual({});
	});

	test("exige motivo con longitud mínima y máxima", () => {
		expect(issues(reverseTransactionSchema, { reason: "" })).toEqual({
			reason: "Escribe el motivo de la reversión.",
		});
		expect(issues(reverseTransactionSchema, { reason: "a" })).toEqual({
			reason: "El motivo debe tener al menos 2 caracteres.",
		});
		expect(
			issues(reverseTransactionSchema, { reason: "a".repeat(241) }),
		).toEqual({
			reason: "El motivo no puede superar los 240 caracteres.",
		});
	});
});
