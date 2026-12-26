import { describe, expect, test } from "vitest";

import {
	buildReportFilters,
	DEFAULT_REPORT_FILTER_STATE,
} from "./report-filters";

const FULL_STATE = {
	...DEFAULT_REPORT_FILTER_STATE,
	accountId: "acc_1",
	categoryId: "cat_1",
	transactionType: "EXPENSE",
	currency: "COP",
	asOf: "2026-11-30",
	includeInactive: true,
	debtId: "55555555-5555-4555-8555-555555555555",
	debtStatus: "ACTIVE",
	goalStatus: "ACTIVE",
	year: "2025",
};

describe("buildReportFilters", () => {
	test("incluye solo los filtros permitidos por el reporte y omite el resto", () => {
		const filters = buildReportFilters(
			["asOf", "currency", "accountIds", "includeInactive"],
			FULL_STATE,
			{ preset: "THIS_MONTH" },
		);

		expect(filters).toEqual({
			asOf: "2026-11-30",
			currency: "COP",
			accountIds: ["acc_1"],
			includeInactive: true,
		});
	});

	test("aplica el periodo global y el rango CUSTOM solo cuando está permitido", () => {
		const custom = buildReportFilters(
			[
				"preset",
				"from",
				"to",
				"currency",
				"accountIds",
				"categoryIds",
				"transactionTypes",
			],
			FULL_STATE,
			{ preset: "CUSTOM", from: "2026-01-01", to: "2026-01-31" },
		);

		expect(custom).toEqual({
			preset: "CUSTOM",
			from: "2026-01-01",
			to: "2026-01-31",
			currency: "COP",
			accountIds: ["acc_1"],
			categoryIds: ["cat_1"],
			transactionTypes: ["EXPENSE"],
		});
	});

	test("en DEBTS el preset global no se envía porque no está permitido, pero el rango CUSTOM sí", () => {
		const withPreset = buildReportFilters(
			["from", "to", "currency", "debtId", "debtStatus"],
			FULL_STATE,
			{ preset: "THIS_MONTH" },
		);

		expect(withPreset).toEqual({
			currency: "COP",
			debtId: "55555555-5555-4555-8555-555555555555",
			debtStatus: "ACTIVE",
		});

		const custom = buildReportFilters(
			["from", "to", "currency", "debtId", "debtStatus"],
			FULL_STATE,
			{ preset: "CUSTOM", from: "2026-02-01", to: "2026-02-28" },
		);

		expect(custom).toMatchObject({
			from: "2026-02-01",
			to: "2026-02-28",
		});
		expect(custom.preset).toBeUndefined();
	});

	test("convierte el año de texto a número solo si está en el rango del contrato", () => {
		expect(
			buildReportFilters(["year", "currency"], FULL_STATE, {
				preset: "THIS_MONTH",
			}),
		).toEqual({ year: 2025, currency: "COP" });

		expect(
			buildReportFilters(
				["year"],
				{ ...FULL_STATE, year: "1969" },
				{ preset: "THIS_MONTH" },
			),
		).toEqual({});

		expect(
			buildReportFilters(
				["year"],
				{ ...FULL_STATE, year: "2201" },
				{ preset: "THIS_MONTH" },
			),
		).toEqual({});
	});
});
