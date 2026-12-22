import * as v from "valibot";
import { describe, expect, test } from "vitest";

import {
	ACCOUNT_INSTITUTION_MAX_LENGTH,
	ACCOUNT_NAME_MAX_LENGTH,
	accountSchema,
	parseIntegerInput,
} from "./account-schema";
import type { AccountFormValues } from "./types";

/** Datos de referencia: todo válido. Cada caso cambia un único campo. */
const VALID: AccountFormValues = {
	name: "Ahorro principal",
	institution: "Bancolombia",
	type: "SAVINGS",
	currency: "COP",
	initialBalance: "1.500.000",
	openedAt: "2024-12-31",
	creditLimit: "",
	billingDay: "",
	paymentDueDay: "",
};

/**
 * Primer mensaje de error por campo, con el mismo camino que resuelve
 * `valibotResolver` (`getDotPath` → ruta anidada). Cada campo muestra una sola
 * causa: la primera que valibot emite.
 */
function issues(values: unknown): Record<string, string> {
	const result = v.safeParse(accountSchema, values);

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

describe("parseIntegerInput", () => {
	test("convierte enteros con o sin separadores de miles y signo", () => {
		expect(parseIntegerInput("1500000")).toBe(1500000);
		expect(parseIntegerInput("1.500.000")).toBe(1500000);
		expect(parseIntegerInput("-1.500.000")).toBe(-1500000);
		expect(parseIntegerInput("  -2.500  ")).toBe(-2500);
		expect(parseIntegerInput("0")).toBe(0);
		expect(parseIntegerInput("+10.000")).toBe(10000);
	});

	test("rechaza decimales, texto y separadores mal formados", () => {
		for (const raw of ["", "   ", "12.50", "1.50", "abc", "1.500,50", "-"]) {
			expect(parseIntegerInput(raw)).toBeNull();
		}
	});
});

describe("accountSchema con datos válidos", () => {
	test("no devuelve errores", () => {
		expect(issues(VALID)).toEqual({});
	});

	test("recorta nombre e institución", () => {
		const result = v.safeParse(accountSchema, {
			...VALID,
			name: "  Ahorro principal  ",
			institution: "  Bancolombia  ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.name).toBe("Ahorro principal");
		expect(result.output.institution).toBe("Bancolombia");
	});

	test("acepta campos opcionales ausentes y los completa vacíos", () => {
		const result = v.safeParse(accountSchema, {
			name: "Ahorro principal",
			type: "SAVINGS",
			currency: "COP",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.institution).toBe("");
		expect(result.output.initialBalance).toBe("");
		expect(result.output.openedAt).toBe("");
		expect(result.output.creditLimit).toBe("");
		expect(result.output.billingDay).toBe("");
		expect(result.output.paymentDueDay).toBe("");
	});

	test("acepta los seis tipos y las tres monedas de S4", () => {
		for (const type of [
			"SAVINGS",
			"CHECKING",
			"CASH",
			"DIGITAL_WALLET",
			"CREDIT_CARD",
			"INVESTMENT",
		] as const) {
			expect(issues({ ...VALID, type })).toEqual({});
		}

		for (const currency of ["COP", "USD", "EUR"] as const) {
			expect(issues({ ...VALID, currency })).toEqual({});
		}
	});
});

describe("accountSchema · nombre", () => {
	test("exige el nombre cuando está vacío o solo tiene espacios", () => {
		const message = "Escribe el nombre de la cuenta.";

		expect(issues({ ...VALID, name: "" })).toEqual({ name: message });
		expect(issues({ ...VALID, name: "   " })).toEqual({ name: message });
	});

	test(`acepta ${ACCOUNT_NAME_MAX_LENGTH} caracteres y rechaza uno más`, () => {
		expect(
			issues({ ...VALID, name: "a".repeat(ACCOUNT_NAME_MAX_LENGTH) }),
		).toEqual({});
		expect(
			issues({ ...VALID, name: "a".repeat(ACCOUNT_NAME_MAX_LENGTH + 1) }),
		).toEqual({
			name: `El nombre de la cuenta no puede superar los ${ACCOUNT_NAME_MAX_LENGTH} caracteres.`,
		});
	});
});

describe("accountSchema · institución", () => {
	test("es opcional pero limita la longitud", () => {
		expect(issues({ ...VALID, institution: "" })).toEqual({});
		expect(
			issues({
				...VALID,
				institution: "a".repeat(ACCOUNT_INSTITUTION_MAX_LENGTH),
			}),
		).toEqual({});
		expect(
			issues({
				...VALID,
				institution: "a".repeat(ACCOUNT_INSTITUTION_MAX_LENGTH + 1),
			}),
		).toEqual({
			institution: `La institución no puede superar los ${ACCOUNT_INSTITUTION_MAX_LENGTH} caracteres.`,
		});
	});
});

describe("accountSchema · tipo y moneda", () => {
	test("exige un tipo de cuenta válido", () => {
		expect(issues({ ...VALID, type: "LOAN" })).toEqual({
			type: "Selecciona un tipo de cuenta.",
		});
	});

	test("exige una moneda soportada", () => {
		expect(issues({ ...VALID, currency: "GBP" })).toEqual({
			currency: "Selecciona una moneda.",
		});
	});
});

describe("accountSchema · saldo inicial", () => {
	test("acepta enteros con separadores de miles, negativos y vacío", () => {
		for (const initialBalance of [
			"",
			"0",
			"1500000",
			"1.500.000",
			"-1.500.000",
			"-999.999.999.999",
			"999.999.999.999",
		]) {
			expect(issues({ ...VALID, initialBalance })).toEqual({});
		}
	});

	test("rechaza decimales y texto con un ejemplo accionable", () => {
		const message =
			"Escribe el saldo inicial como un número entero, por ejemplo 1.500.000.";

		for (const initialBalance of ["12.50", "1.500,50", "abc", "1.50"]) {
			expect(issues({ ...VALID, initialBalance })).toEqual({
				initialBalance: message,
			});
		}
	});

	test("rechaza importes fuera del rango permitido", () => {
		const message =
			"El saldo inicial debe estar entre -999.999.999.999 y 999.999.999.999.";

		expect(issues({ ...VALID, initialBalance: "1.000.000.000.000" })).toEqual({
			initialBalance: message,
		});
		expect(issues({ ...VALID, initialBalance: "-1.000.000.000.000" })).toEqual({
			initialBalance: message,
		});
	});
});

describe("accountSchema · fecha de apertura", () => {
	test("es opcional", () => {
		expect(issues({ ...VALID, openedAt: "" })).toEqual({});
	});

	test("acepta hoy y fechas pasadas", () => {
		const now = new Date();
		const today = [
			now.getFullYear(),
			String(now.getMonth() + 1).padStart(2, "0"),
			String(now.getDate()).padStart(2, "0"),
		].join("-");

		expect(issues({ ...VALID, openedAt: today })).toEqual({});
		expect(issues({ ...VALID, openedAt: "2020-01-15" })).toEqual({});
	});

	test("rechaza formatos inválidos o fechas inexistentes", () => {
		const message = "Escribe una fecha de apertura válida.";

		for (const openedAt of ["31/12/2024", "2025-02-31", "2024-13-01"]) {
			expect(issues({ ...VALID, openedAt })).toEqual({ openedAt: message });
		}
	});

	test("rechaza fechas futuras", () => {
		expect(issues({ ...VALID, openedAt: "2999-01-01" })).toEqual({
			openedAt: "La fecha de apertura no puede ser futura.",
		});
	});
});

describe("accountSchema · tarjeta de crédito", () => {
	const CARD: AccountFormValues = {
		...VALID,
		type: "CREDIT_CARD",
		creditLimit: "5.000.000",
		billingDay: "15",
		paymentDueDay: "10",
	};

	test("acepta cupo, día de facturación y día de pago válidos", () => {
		expect(issues(CARD)).toEqual({});
	});

	test("los tres campos son opcionales aunque el tipo sea tarjeta", () => {
		expect(
			issues({
				...CARD,
				creditLimit: "",
				billingDay: "",
				paymentDueDay: "",
			}),
		).toEqual({});
	});

	test("valida el cupo como entero no negativo dentro de rango", () => {
		expect(issues({ ...CARD, creditLimit: "abc" })).toEqual({
			creditLimit:
				"Escribe el cupo de crédito como un número entero, por ejemplo 5.000.000.",
		});
		expect(issues({ ...CARD, creditLimit: "-100" })).toEqual({
			creditLimit: "El cupo de crédito debe estar entre 0 y 999.999.999.999.",
		});
		expect(issues({ ...CARD, creditLimit: "1.000.000.000.000" })).toEqual({
			creditLimit: "El cupo de crédito debe estar entre 0 y 999.999.999.999.",
		});
	});

	test("valida los días entre 1 y 31", () => {
		for (const billingDay of ["0", "32", "abc"]) {
			expect(issues({ ...CARD, billingDay })).toEqual({
				billingDay:
					"El día de facturación debe ser un número entero entre 1 y 31.",
			});
		}

		for (const paymentDueDay of ["0", "32", "1.5"]) {
			expect(issues({ ...CARD, paymentDueDay })).toEqual({
				paymentDueDay: "El día de pago debe ser un número entero entre 1 y 31.",
			});
		}
	});

	test("ignora los campos de tarjeta cuando el tipo no es tarjeta", () => {
		expect(
			issues({
				...VALID,
				type: "SAVINGS",
				creditLimit: "abc",
				billingDay: "99",
				paymentDueDay: "0",
			}),
		).toEqual({});
	});
});

describe("accountSchema · errores acumulados", () => {
	test("reporta todos los campos inválidos a la vez", () => {
		expect(
			issues({
				...VALID,
				name: " ",
				type: "LOAN",
				currency: "GBP",
				initialBalance: "abc",
				openedAt: "2999-01-01",
			}),
		).toEqual({
			name: "Escribe el nombre de la cuenta.",
			type: "Selecciona un tipo de cuenta.",
			currency: "Selecciona una moneda.",
			initialBalance:
				"Escribe el saldo inicial como un número entero, por ejemplo 1.500.000.",
			openedAt: "La fecha de apertura no puede ser futura.",
		});
	});
});
