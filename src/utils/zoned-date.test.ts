import { describe, expect, test } from "vitest";

import {
	DEFAULT_WORKSPACE_TIMEZONE,
	dateOnlyToEndOfDayInstant,
	dateOnlyToStartOfDayInstant,
	instantToDateOnlyInTimeZone,
	resolveTimeZone,
} from "./zoned-date";

describe("zoned-date (KAN-294)", () => {
	test("interpreta la fecha en America/Bogota (UTC-5), no en UTC", () => {
		expect(dateOnlyToStartOfDayInstant("2026-12-01", "America/Bogota")).toBe(
			"2026-12-01T05:00:00.000Z",
		);
		expect(dateOnlyToEndOfDayInstant("2026-12-01", "America/Bogota")).toBe(
			"2026-12-02T04:59:59.999Z",
		);
		expect(dateOnlyToStartOfDayInstant("2026-12-01", "America/Bogota")).toBe(
			"2026-12-01T05:00:00.000Z",
		);
	});

	test("primer día del mes queda dentro de diciembre en Bogotá", () => {
		const start = dateOnlyToStartOfDayInstant("2026-12-01", "America/Bogota");
		const end = dateOnlyToEndOfDayInstant("2026-12-01", "America/Bogota");
		expect(start).toBe("2026-12-01T05:00:00.000Z");
		expect(new Date(start ?? "").toISOString().slice(0, 10)).toBe("2026-12-01");
		expect(end).toBe("2026-12-02T04:59:59.999Z");
	});

	test("UTC se mantiene en medianoche y fin de día UTC", () => {
		expect(dateOnlyToStartOfDayInstant("2026-12-01", "UTC")).toBe(
			"2026-12-01T00:00:00.000Z",
		);
		expect(dateOnlyToEndOfDayInstant("2026-12-01", "UTC")).toBe(
			"2026-12-01T23:59:59.999Z",
		);
	});

	test("respeta el horario de verano (DST) al calcular los límites", () => {
		// 2026-03-08: Nueva York pasa a EDT (UTC-4) a las 02:00 locales.
		expect(dateOnlyToStartOfDayInstant("2026-03-08", "America/New_York")).toBe(
			"2026-03-08T05:00:00.000Z",
		);
		expect(dateOnlyToEndOfDayInstant("2026-03-08", "America/New_York")).toBe(
			"2026-03-09T03:59:59.999Z",
		);
		// 2026-11-01: vuelve a EST (UTC-5).
		expect(dateOnlyToStartOfDayInstant("2026-11-01", "America/New_York")).toBe(
			"2026-11-01T04:00:00.000Z",
		);
		expect(dateOnlyToEndOfDayInstant("2026-11-01", "America/New_York")).toBe(
			"2026-11-02T04:59:59.999Z",
		);
	});

	test("la zona por defecto es America/Bogota y una inválida cae a ella", () => {
		expect(DEFAULT_WORKSPACE_TIMEZONE).toBe("America/Bogota");
		expect(resolveTimeZone(undefined)).toBe("America/Bogota");
		expect(resolveTimeZone("Zona/Inventada")).toBe("America/Bogota");
		expect(resolveTimeZone("UTC")).toBe("UTC");
	});

	test("rechaza fechas con formato inválido o imposibles", () => {
		expect(dateOnlyToStartOfDayInstant("2026-02-30")).toBeNull();
		expect(dateOnlyToStartOfDayInstant("2026-12-01T00:00:00Z")).toBeNull();
		expect(dateOnlyToEndOfDayInstant("01/12/2026")).toBeNull();
	});
});

describe("instantToDateOnlyInTimeZone (KAN-294)", () => {
	test("el fin de día local vuelve a mostrar la fecha original en Bogotá", () => {
		expect(
			instantToDateOnlyInTimeZone("2026-12-01T04:59:59.999Z", "America/Bogota"),
		).toBe("2026-11-30");
		expect(
			instantToDateOnlyInTimeZone("2026-11-01T05:00:00.000Z", "America/Bogota"),
		).toBe("2026-11-01");
	});

	test("en una zona positiva usa la fecha local y no la UTC", () => {
		expect(
			instantToDateOnlyInTimeZone("2026-11-30T23:00:00.000Z", "Europe/Madrid"),
		).toBe("2026-12-01");
	});

	test("en UTC devuelve la fecha UTC y rechaza instantes inválidos", () => {
		expect(instantToDateOnlyInTimeZone("2026-11-30T23:59:59.999Z", "UTC")).toBe(
			"2026-11-30",
		);
		expect(instantToDateOnlyInTimeZone("no-es-fecha", "UTC")).toBeNull();
	});
});
