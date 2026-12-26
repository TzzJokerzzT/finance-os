import { describe, expect, test } from "vitest";

import {
	isValidIsoDate,
	parsePeriodParams,
	toAnalyticsQuery,
	toPeriodSearchParams,
} from "./period-params";

describe("parsePeriodParams (S1)", () => {
	test("usa THIS_MONTH por defecto sin parámetros o con preset desconocido", () => {
		expect(parsePeriodParams({})).toEqual({ preset: "THIS_MONTH" });
		expect(parsePeriodParams({ preset: "MAÑANA" })).toEqual({
			preset: "THIS_MONTH",
		});
	});

	test("acepta cualquier preset del contrato", () => {
		expect(parsePeriodParams({ preset: "CURRENT_YEAR" })).toEqual({
			preset: "CURRENT_YEAR",
		});
		expect(parsePeriodParams({ preset: "CURRENT_QUARTER" })).toEqual({
			preset: "CURRENT_QUARTER",
		});
	});

	test("CUSTOM exige fechas ISO válidas y en orden", () => {
		expect(
			parsePeriodParams({
				preset: "CUSTOM",
				from: "2025-01-01",
				to: "2025-01-31",
			}),
		).toEqual({ preset: "CUSTOM", from: "2025-01-01", to: "2025-01-31" });

		expect(parsePeriodParams({ preset: "CUSTOM", from: "2025-01-01" })).toEqual(
			{ preset: "THIS_MONTH" },
		);
		expect(
			parsePeriodParams({
				preset: "CUSTOM",
				from: "2025-02-30",
				to: "2025-03-01",
			}),
		).toEqual({ preset: "THIS_MONTH" });
		expect(
			parsePeriodParams({
				preset: "CUSTOM",
				from: "2025-02-01",
				to: "2025-01-01",
			}),
		).toEqual({ preset: "THIS_MONTH" });
	});

	test("isValidIsoDate rechaza formatos y fechas imposibles", () => {
		expect(isValidIsoDate("2025-12-31")).toBe(true);
		expect(isValidIsoDate("2025-2-1")).toBe(false);
		expect(isValidIsoDate("2025-02-29")).toBe(false);
		expect(isValidIsoDate("2026-01-01T00:00:00Z")).toBe(false);
	});
});

describe("serialización del periodo (S1)", () => {
	test("solo CUSTOM lleva from y to", () => {
		expect(
			toPeriodSearchParams({
				preset: "CUSTOM",
				from: "2025-01-01",
				to: "2025-01-31",
			}),
		).toEqual({ preset: "CUSTOM", from: "2025-01-01", to: "2025-01-31" });
		expect(toPeriodSearchParams({ preset: "TODAY" })).toEqual({
			preset: "TODAY",
		});
	});

	test("la query de endpoints omite fechas fuera de CUSTOM", () => {
		expect(toAnalyticsQuery({ preset: "LAST_MONTH" })).toEqual({
			preset: "LAST_MONTH",
		});
		expect(
			toAnalyticsQuery({
				preset: "CUSTOM",
				from: "2025-01-01",
				to: "2025-01-31",
			}),
		).toEqual({ preset: "CUSTOM", from: "2025-01-01", to: "2025-01-31" });
	});
});
