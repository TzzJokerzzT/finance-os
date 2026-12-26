import { describe, expect, test } from "vitest";

import {
	FORBIDDEN_MESSAGE,
	mapReportApiError,
	OBJECT_STORAGE_NOT_CONFIGURED_MESSAGE,
	RATE_LIMITED_MESSAGE,
	REPORT_EXPORT_EXPIRED_MESSAGE,
	REPORT_EXPORT_NOT_FOUND_MESSAGE,
	REPORT_FALLBACK_MESSAGE,
	REPORT_FUTURE_YEAR_NOT_ALLOWED_MESSAGE,
	REPORT_INVALID_FILTERS_MESSAGE,
	REPORT_NOT_FOUND_MESSAGE,
	REPORT_RANGE_LIMIT_EXCEEDED_MESSAGE,
	REPORT_ROW_LIMIT_EXCEEDED_MESSAGE,
	SESSION_EXPIRED_MESSAGE,
	toReportApiError,
	VALIDATION_ERROR_MESSAGE,
} from "./reports-api-errors";

function errorBody(code: string, message = "Error del backend") {
	return {
		status: "error",
		data: null,
		message,
		errors: { code, fields: null },
	};
}

function axiosError(status: number, data: unknown) {
	return {
		isAxiosError: true,
		response: { status, data },
	};
}

describe("mapReportApiError", () => {
	test("mapea todos los códigos S7 a mensajes en español", () => {
		const cases: Array<[string, string]> = [
			["REPORT_NOT_FOUND", REPORT_NOT_FOUND_MESSAGE],
			["REPORT_EXPORT_NOT_FOUND", REPORT_EXPORT_NOT_FOUND_MESSAGE],
			["REPORT_EXPORT_EXPIRED", REPORT_EXPORT_EXPIRED_MESSAGE],
			["REPORT_INVALID_FILTERS", REPORT_INVALID_FILTERS_MESSAGE],
			["REPORT_RANGE_LIMIT_EXCEEDED", REPORT_RANGE_LIMIT_EXCEEDED_MESSAGE],
			["REPORT_ROW_LIMIT_EXCEEDED", REPORT_ROW_LIMIT_EXCEEDED_MESSAGE],
			[
				"REPORT_FUTURE_YEAR_NOT_ALLOWED",
				REPORT_FUTURE_YEAR_NOT_ALLOWED_MESSAGE,
			],
			["OBJECT_STORAGE_NOT_CONFIGURED", OBJECT_STORAGE_NOT_CONFIGURED_MESSAGE],
			["VALIDATION_ERROR", VALIDATION_ERROR_MESSAGE],
		];

		for (const [code, expected] of cases) {
			const result = mapReportApiError(errorBody(code));

			expect(result.message).toBe(expected);
		}
	});

	test("usa el mensaje general del backend cuando el código es desconocido", () => {
		const result = mapReportApiError({
			status: "error",
			data: null,
			message: "No pudimos generar el reporte.",
			errors: { code: "SOMETHING_NEW" },
		});

		expect(result.message).toBe("No pudimos generar el reporte.");
	});

	test("cae al mensaje por defecto cuando no hay código ni mensaje", () => {
		expect(mapReportApiError({ message: "" }).message).toBe(
			REPORT_FALLBACK_MESSAGE,
		);
		expect(mapReportApiError(null).message).toBe(REPORT_FALLBACK_MESSAGE);
	});
});

describe("toReportApiError", () => {
	test("mapea 401, 403 y 429 a mensajes propios", () => {
		expect(toReportApiError(axiosError(401, null)).message).toBe(
			SESSION_EXPIRED_MESSAGE,
		);
		expect(toReportApiError(axiosError(403, null)).message).toBe(
			FORBIDDEN_MESSAGE,
		);
		expect(toReportApiError(axiosError(429, null)).message).toBe(
			RATE_LIMITED_MESSAGE,
		);
	});

	test("mapea los códigos S7 recibidos en errores HTTP", () => {
		expect(
			toReportApiError(
				axiosError(422, errorBody("REPORT_FUTURE_YEAR_NOT_ALLOWED")),
			).message,
		).toBe(REPORT_FUTURE_YEAR_NOT_ALLOWED_MESSAGE);

		expect(
			toReportApiError(
				axiosError(503, errorBody("OBJECT_STORAGE_NOT_CONFIGURED")),
			).message,
		).toBe(OBJECT_STORAGE_NOT_CONFIGURED_MESSAGE);
	});

	test("explica la conexión cuando no hay respuesta", () => {
		expect(
			toReportApiError({ isAxiosError: true, response: undefined }).message,
		).toBe(
			"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.",
		);
	});
});
