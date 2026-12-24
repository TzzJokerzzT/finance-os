import * as v from "valibot";
import { describe, expect, test } from "vitest";

import { budgetSchema } from "./budget-schema";
import type { BudgetFormValues } from "./types";

const VALID: BudgetFormValues = {
	categoryId: "cat_1",
	name: "Alimentación",
	periodType: "MONTHLY",
	startDate: "2026-11-01",
	endDate: "2026-11-30",
	limitAmount: "1.500.000",
	rolloverEnabled: false,
	allowNegativeRollover: false,
	alertThresholds: [70, 90, 100],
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

describe("budgetSchema con datos válidos", () => {
	test("acepta un presupuesto mensual y uno por rango personalizado", () => {
		expect(issues(budgetSchema, VALID)).toEqual({});
		expect(
			issues(budgetSchema, {
				...VALID,
				periodType: "CUSTOM",
				startDate: "2026-11-01",
				endDate: "2026-12-15",
			}),
		).toEqual({});
	});

	test("recorta texto y aplica defectos a banderas opcionales", () => {
		const result = v.safeParse(budgetSchema, {
			...VALID,
			categoryId: "  cat_1  ",
			name: "  Alimentación  ",
			rolloverEnabled: undefined,
			allowNegativeRollover: undefined,
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.categoryId).toBe("cat_1");
		expect(result.output.name).toBe("Alimentación");
		expect(result.output.rolloverEnabled).toBe(false);
		expect(result.output.allowNegativeRollover).toBe(false);
	});

	test("acepta umbrales opcionales entre 1 y 500", () => {
		expect(
			issues(budgetSchema, { ...VALID, alertThresholds: undefined }),
		).toEqual({});
		expect(
			issues(budgetSchema, { ...VALID, alertThresholds: [1, 70, 500] }),
		).toEqual({});
	});

	test("rechaza umbrales fuera de rango o no enteros", () => {
		const message = "Cada umbral debe ser un número entero entre 1 y 500.";

		for (const alertThresholds of [[0], [501], [70.5]]) {
			expect(issues(budgetSchema, { ...VALID, alertThresholds })).toEqual({
				alertThresholds: message,
			});
		}
	});
});

describe("budgetSchema · campos obligatorios", () => {
	test("exige categoría", () => {
		expect(issues(budgetSchema, { ...VALID, categoryId: "  " })).toEqual({
			categoryId: "Selecciona una categoría.",
		});
	});

	test("exige nombre entre 2 y 80 caracteres", () => {
		expect(issues(budgetSchema, { ...VALID, name: "" })).toEqual({
			name: "Escribe el nombre del presupuesto.",
		});
		expect(issues(budgetSchema, { ...VALID, name: "A" })).toEqual({
			name: "El nombre del presupuesto debe tener al menos 2 caracteres.",
		});
		expect(issues(budgetSchema, { ...VALID, name: "x".repeat(81) })).toEqual({
			name: "El nombre del presupuesto no puede superar los 80 caracteres.",
		});
	});

	test("rechaza un periodo distinto de MONTHLY o CUSTOM", () => {
		expect(issues(budgetSchema, { ...VALID, periodType: "WEEKLY" })).toEqual({
			periodType: "Selecciona un periodo válido.",
		});
	});
});

describe("budgetSchema · fechas", () => {
	test("exige fechas de calendario válidas en formato YYYY-MM-DD", () => {
		for (const startDate of ["", "01/11/2026", "2026-02-31"]) {
			expect(issues(budgetSchema, { ...VALID, startDate })).toEqual({
				startDate: "Escribe una fecha de inicio válida.",
			});
		}
		for (const endDate of ["", "30/11/2026", "2026-11-31"]) {
			expect(issues(budgetSchema, { ...VALID, endDate })).toEqual({
				endDate: "Escribe una fecha de fin válida.",
			});
		}
	});

	test("permite misma fecha de inicio y fin y rechaza fin anterior", () => {
		expect(
			issues(budgetSchema, {
				...VALID,
				startDate: "2026-11-15",
				endDate: "2026-11-15",
			}),
		).toEqual({});
		expect(
			issues(budgetSchema, {
				...VALID,
				startDate: "2026-11-15",
				endDate: "2026-11-14",
			}),
		).toEqual({
			endDate: "La fecha de fin no puede ser anterior a la fecha de inicio.",
		});
	});
});

describe("budgetSchema · monto asignado", () => {
	test("acepta enteros desde 10.000 con puntos o espacios de miles", () => {
		for (const limitAmount of ["10000", "10.000", "1.500.000", "1 500 000"]) {
			expect(issues(budgetSchema, { ...VALID, limitAmount })).toEqual({});
		}
	});

	test("rechaza vacío, texto y decimales con ejemplo accionable", () => {
		const message =
			"Escribe el monto asignado como un número entero, por ejemplo 1.500.000.";

		for (const limitAmount of ["", "   ", "abc", "12,50", "15000.50"]) {
			expect(issues(budgetSchema, { ...VALID, limitAmount })).toEqual({
				limitAmount: message,
			});
		}
	});

	test("rechaza montos menores al mínimo de $10.000", () => {
		const message = "El monto asignado debe ser de al menos $10.000.";

		for (const limitAmount of ["9999", "0", "-10000"]) {
			expect(issues(budgetSchema, { ...VALID, limitAmount })).toEqual({
				limitAmount: message,
			});
		}
	});
});
