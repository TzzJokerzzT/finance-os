import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, test } from "vitest";

import { NETWORK_MESSAGE } from "@/src/utils/error-default-message";

import {
	ANALYTICS_FALLBACK_MESSAGE,
	toAnalyticsApiError,
} from "./analytics-api-errors";
import {
	NOTIFICATION_FALLBACK_MESSAGE,
	toNotificationApiError,
} from "./notifications-api-errors";

function apiError(status: number, data: unknown): AxiosError {
	return new AxiosError("Request failed", undefined, undefined, undefined, {
		status,
		statusText: "",
		headers: {},
		config: {} as AxiosResponse["config"],
		data,
	});
}

function errorEnvelope(code: string, fields: unknown = null) {
	return {
		status: "error",
		data: null,
		message: "",
		errors: { code, fields },
	};
}

describe("toAnalyticsApiError (S6)", () => {
	test("traduce INVALID_PERIOD_RANGE a un mensaje en español", () => {
		expect(
			toAnalyticsApiError(apiError(400, errorEnvelope("INVALID_PERIOD_RANGE"))),
		).toEqual({
			fieldErrors: {},
			message: "El periodo o rango de fechas indicado no es válido.",
		});
	});

	test("traduce INVALID_ANALYTICS_QUERY a un mensaje en español", () => {
		expect(
			toAnalyticsApiError(
				apiError(400, errorEnvelope("INVALID_ANALYTICS_QUERY")),
			),
		).toEqual({
			fieldErrors: {},
			message: "Los parámetros de consulta analítica no son válidos.",
		});
	});

	test("traduce VALIDATION_ERROR y conserva los campos enviados", () => {
		expect(
			toAnalyticsApiError(
				apiError(
					400,
					errorEnvelope("VALIDATION_ERROR", {
						minSampleSize: ["Debe estar entre 2 y 50."],
					}),
				),
			),
		).toEqual({
			fieldErrors: { minSampleSize: "Debe estar entre 2 y 50." },
			message:
				"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.",
		});
	});

	test("traduce 401, 403 y 429 con mensajes propios", () => {
		expect(toAnalyticsApiError(apiError(401, {}))).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
		expect(toAnalyticsApiError(apiError(403, {}))).toEqual({
			fieldErrors: {},
			message: "No tienes permiso para hacer esto en este espacio.",
		});
		expect(toAnalyticsApiError(apiError(429, {}))).toEqual({
			fieldErrors: {},
			message: "Demasiadas solicitudes. Espera un momento antes de reintentar.",
		});
	});

	test("usa el fallback propio sin código conocido ni red", () => {
		expect(toAnalyticsApiError(apiError(500, {}))).toEqual({
			fieldErrors: {},
			message: ANALYTICS_FALLBACK_MESSAGE,
		});
		expect(toAnalyticsApiError(new Error("boom"))).toEqual({
			fieldErrors: {},
			message: ANALYTICS_FALLBACK_MESSAGE,
		});
		expect(
			toAnalyticsApiError(
				new AxiosError("Network Error", undefined, undefined, undefined),
			),
		).toEqual({
			fieldErrors: {},
			message: NETWORK_MESSAGE,
		});
	});
});

describe("toNotificationApiError (S6)", () => {
	test("traduce NOTIFICATION_NOT_FOUND e INVALID_NOTIFICATION_CONFIG", () => {
		expect(
			toNotificationApiError(
				apiError(404, errorEnvelope("NOTIFICATION_NOT_FOUND")),
			),
		).toEqual({
			fieldErrors: {},
			message: "No encontramos la notificación solicitada.",
		});
		expect(
			toNotificationApiError(
				apiError(400, errorEnvelope("INVALID_NOTIFICATION_CONFIG")),
			),
		).toEqual({
			fieldErrors: {},
			message: "La configuración de la alerta o notificación no es válida.",
		});
	});

	test("traduce VALIDATION_ERROR, 401, 403 y 429", () => {
		expect(
			toNotificationApiError(apiError(400, errorEnvelope("VALIDATION_ERROR"))),
		).toEqual({
			fieldErrors: {},
			message:
				"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.",
		});
		expect(toNotificationApiError(apiError(401, {}))).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
		expect(toNotificationApiError(apiError(403, {}))).toEqual({
			fieldErrors: {},
			message: "No tienes permiso para hacer esto en este espacio.",
		});
		expect(toNotificationApiError(apiError(429, {}))).toEqual({
			fieldErrors: {},
			message: "Demasiadas solicitudes. Espera un momento antes de reintentar.",
		});
	});

	test("usa el fallback propio y explica fallos de red", () => {
		expect(toNotificationApiError(apiError(500, {}))).toEqual({
			fieldErrors: {},
			message: NOTIFICATION_FALLBACK_MESSAGE,
		});
		expect(
			toNotificationApiError(
				new AxiosError("Network Error", undefined, undefined, undefined),
			),
		).toEqual({
			fieldErrors: {},
			message: NETWORK_MESSAGE,
		});
	});
});
