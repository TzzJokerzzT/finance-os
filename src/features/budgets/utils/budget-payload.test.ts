import { describe, expect, test } from "vitest";

import {
	normalizeAlertThresholds,
	toCreateBudgetPayload,
	toUpdateBudgetPayload,
} from "./budget-payload";
import type { BudgetFormValues } from "./types";

const VALUES: BudgetFormValues = {
	categoryId: "  cat_1  ",
	name: "  Alimentación  ",
	periodType: "MONTHLY",
	startDate: "2026-11-01",
	endDate: "2026-11-30",
	limitAmount: "1.500.000",
	rolloverEnabled: true,
	allowNegativeRollover: false,
	alertThresholds: [90, 70, 100],
};

describe("normalizeAlertThresholds", () => {
	test("ordena, deduplica y descarta valores fuera de rango", () => {
		expect(normalizeAlertThresholds([100, 70, 90, 70, 0, 501, 80.5])).toEqual([
			70, 90, 100,
		]);
	});

	test("devuelve undefined para una lista vacía o ausente", () => {
		expect(normalizeAlertThresholds([])).toBeUndefined();
		expect(normalizeAlertThresholds()).toBeUndefined();
	});
});

describe("toCreateBudgetPayload", () => {
	test("traduce al contrato exacto de POST con fechas ISO", () => {
		const payload = toCreateBudgetPayload(VALUES);

		expect(payload).toEqual({
			categoryId: "cat_1",
			name: "Alimentación",
			periodType: "MONTHLY",
			startDate: "2026-11-01T00:00:00.000Z",
			endDate: "2026-11-30T23:59:59.999Z",
			limitAmount: 1500000,
			rolloverEnabled: true,
			allowNegativeRollover: false,
			alertThresholds: [70, 90, 100],
		});
	});

	test("un rango de un solo día cubre el día completo", () => {
		const payload = toCreateBudgetPayload({
			...VALUES,
			startDate: "2026-11-15",
			endDate: "2026-11-15",
		});

		expect(payload.startDate).toBe("2026-11-15T00:00:00.000Z");
		expect(payload.endDate).toBe("2026-11-15T23:59:59.999Z");
	});

	test("acepta espacios en el monto y omite umbrales vacíos", () => {
		const payload = toCreateBudgetPayload({
			...VALUES,
			limitAmount: "1 500 000",
			alertThresholds: [],
		});

		expect(payload.limitAmount).toBe(1500000);
		expect(payload).not.toHaveProperty("alertThresholds");
		expect(payload).not.toHaveProperty("currency");
	});

	test("infiere un timestamp ISO si la fecha ya viene como ISO", () => {
		const payload = toCreateBudgetPayload({
			...VALUES,
			startDate: "2026-11-01T00:00:00.000Z",
			endDate: "2026-11-30T23:59:59.999Z",
		});

		expect(payload.startDate).toBe("2026-11-01T00:00:00.000Z");
		expect(payload.endDate).toBe("2026-11-30T23:59:59.999Z");
	});

	test("no muta los valores del formulario", () => {
		const values = { ...VALUES, alertThresholds: [90, 70] };

		toCreateBudgetPayload(values);

		expect(values).toEqual({ ...VALUES, alertThresholds: [90, 70] });
	});
});

describe("toUpdateBudgetPayload", () => {
	test("sin original envía todos los campos editables por PATCH", () => {
		const payload = toUpdateBudgetPayload(VALUES);

		expect(payload).toEqual({
			name: "Alimentación",
			limitAmount: 1500000,
			rolloverEnabled: true,
			allowNegativeRollover: false,
			alertThresholds: [70, 90, 100],
		});
		expect(payload).not.toHaveProperty("categoryId");
		expect(payload).not.toHaveProperty("periodType");
		expect(payload).not.toHaveProperty("startDate");
		expect(payload).not.toHaveProperty("endDate");
	});

	test("con original omite los campos que no cambiaron", () => {
		const payload = toUpdateBudgetPayload(
			{ ...VALUES, name: "  Alimentación mensual  " },
			{ ...VALUES, limitAmount: "1500000" },
		);

		expect(payload).toEqual({ name: "Alimentación mensual" });
	});

	test("detecta cambios en monto, banderas y umbrales", () => {
		const original: BudgetFormValues = {
			...VALUES,
			limitAmount: "1.500.000",
			rolloverEnabled: false,
			allowNegativeRollover: false,
			alertThresholds: [70, 90, 100],
		};
		const payload = toUpdateBudgetPayload(
			{
				...original,
				limitAmount: "2 000 000",
				rolloverEnabled: true,
				allowNegativeRollover: true,
				alertThresholds: [100, 80, 80],
			},
			original,
		);

		expect(payload).toEqual({
			limitAmount: 2000000,
			rolloverEnabled: true,
			allowNegativeRollover: true,
			alertThresholds: [80, 100],
		});
	});

	test("sin cambios devuelve un cuerpo vacío", () => {
		expect(toUpdateBudgetPayload(VALUES, { ...VALUES })).toEqual({});
	});

	test("envía lista vacía si se limpian los umbrales definidos", () => {
		const payload = toUpdateBudgetPayload(
			{ ...VALUES, alertThresholds: [] },
			VALUES,
		);

		expect(payload).toEqual({ alertThresholds: [] });
	});
});
