import { describe, expect, test } from "vitest";

import {
	BUDGET_HEALTH_STATUS_LABELS,
	BUDGET_HEALTH_STATUS_OPTIONS,
	BUDGET_MINIMUM_AMOUNT,
	BUDGET_PERIOD_TYPE_LABELS,
	BUDGET_PERIOD_TYPE_OPTIONS,
	BUDGET_STATUS_LABELS,
	BUDGET_STATUS_OPTIONS,
	DEFAULT_ALERT_THRESHOLDS,
	DEFAULT_BUDGET_FORM_VALUES,
	FIELD_ALIASES,
	NOTIFICATION_SEVERITY_LABELS,
	NOTIFICATION_SEVERITY_OPTIONS,
} from "./constants";

describe("constants de presupuestos", () => {
	test("etiqueta periodos y estados del backend en español", () => {
		expect(BUDGET_PERIOD_TYPE_LABELS).toEqual({
			MONTHLY: "Mensual",
			CUSTOM: "Rango de fechas",
		});
		expect(BUDGET_STATUS_LABELS).toEqual({
			ACTIVE: "Activo",
			ARCHIVED: "Archivado",
		});
		expect(BUDGET_HEALTH_STATUS_LABELS).toEqual({
			ON_TRACK: "En curso",
			WARNING: "Alerta",
			EXCEEDED: "Excedido",
		});
	});

	test("expone opciones {id, label} compatibles con Select y ComboBox", () => {
		expect(BUDGET_PERIOD_TYPE_OPTIONS).toEqual([
			{ id: "MONTHLY", label: "Mensual" },
			{ id: "CUSTOM", label: "Rango de fechas" },
		]);
		expect(BUDGET_STATUS_OPTIONS).toEqual([
			{ id: "ACTIVE", label: "Activo" },
			{ id: "ARCHIVED", label: "Archivado" },
		]);
		expect(BUDGET_HEALTH_STATUS_OPTIONS).toHaveLength(3);
	});

	test("expone severidades y su mínimo/umbrales por defecto", () => {
		expect(NOTIFICATION_SEVERITY_LABELS).toEqual({
			INFO: "Información",
			WARNING: "Advertencia",
			CRITICAL: "Crítico",
		});
		expect(NOTIFICATION_SEVERITY_OPTIONS).toContainEqual({
			id: "CRITICAL",
			label: "Crítico",
		});
		expect(BUDGET_MINIMUM_AMOUNT).toBe(10000);
		expect(DEFAULT_ALERT_THRESHOLDS).toEqual([70, 90, 100]);
	});

	test("normaliza los alias de campos del backend", () => {
		expect(FIELD_ALIASES.categoryid).toBe("categoryId");
		expect(FIELD_ALIASES.periodtype).toBe("periodType");
		expect(FIELD_ALIASES.startdate).toBe("startDate");
		expect(FIELD_ALIASES.limitamount).toBe("limitAmount");
		expect(FIELD_ALIASES.alertthresholds).toBe("alertThresholds");
		expect(FIELD_ALIASES.allownegativerollover).toBe("allowNegativeRollover");
	});

	test("ofrece valores por defecto del formulario", () => {
		expect(DEFAULT_BUDGET_FORM_VALUES).toMatchObject({
			categoryId: "",
			name: "",
			periodType: "MONTHLY",
			startDate: "",
			endDate: "",
			limitAmount: "",
			rolloverEnabled: false,
			allowNegativeRollover: false,
			alertThresholds: [70, 90, 100],
		});
	});
});
