import { isAxiosError } from "axios";

import { NETWORK_MESSAGE } from "@/src/utils/error-default-message";

import type { AnalyticsApiError } from "./types";

/**
 * Traducción de errores de `/api/v1/analytics` (S6): códigos de contrato y
 * estados 400/401/403/429 con mensajes en español y fallback propio.
 */

export const ANALYTICS_FALLBACK_MESSAGE =
	"No pudimos cargar la información analítica. Inténtalo de nuevo.";
const BAD_REQUEST_MESSAGE =
	"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED_MESSAGE = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN_MESSAGE = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED_MESSAGE =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND_MESSAGE = "No encontramos el recurso solicitado.";

type UnknownRecord = Record<string, unknown>;

const CODE_RULES: Record<string, string> = {
	INVALID_PERIOD_RANGE: "El periodo o rango de fechas indicado no es válido.",
	INVALID_ANALYTICS_QUERY:
		"Los parámetros de consulta analítica no son válidos.",
	VALIDATION_ERROR: BAD_REQUEST_MESSAGE,
};

function isRecord(value: unknown): value is UnknownRecord {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstMessage(value: unknown): string | undefined {
	if (typeof value === "string") {
		return value.trim() || undefined;
	}

	if (Array.isArray(value)) {
		for (const entry of value) {
			const message = firstMessage(entry);
			if (message) {
				return message;
			}
		}
	}

	return undefined;
}

function extractCode(body: UnknownRecord): string | undefined {
	const errors = body.errors;

	if (isRecord(errors) && typeof errors.code === "string") {
		return errors.code;
	}

	return typeof body.code === "string" ? body.code : undefined;
}

function collectFieldErrors(fields: unknown): Record<string, string> {
	const fieldErrors: Record<string, string> = {};

	if (!isRecord(fields)) {
		return fieldErrors;
	}

	for (const [key, value] of Object.entries(fields)) {
		const message = firstMessage(value);
		if (message) {
			fieldErrors[key] = message;
		}
	}

	return fieldErrors;
}

function fieldsFromBody(body: UnknownRecord): Record<string, string> {
	const errors = body.errors;

	if (isRecord(errors) && "fields" in errors) {
		return collectFieldErrors(errors.fields);
	}

	if (Array.isArray(errors)) {
		const fieldErrors: Record<string, string> = {};
		for (const entry of errors) {
			if (!isRecord(entry)) {
				continue;
			}
			const rawKey = entry.field ?? entry.path ?? entry.property;
			const key = Array.isArray(rawKey) ? rawKey[rawKey.length - 1] : rawKey;
			const message = firstMessage(entry.message);
			if (typeof key === "string" && message) {
				fieldErrors[key] = message;
			}
		}
		return fieldErrors;
	}

	return collectFieldErrors(errors);
}

export function mapAnalyticsApiError(body: unknown): AnalyticsApiError {
	if (!isRecord(body)) {
		return { fieldErrors: {}, message: ANALYTICS_FALLBACK_MESSAGE };
	}

	const fieldErrors = fieldsFromBody(body);
	const code = extractCode(body);
	const ruleMessage = code ? CODE_RULES[code] : undefined;

	if (ruleMessage) {
		return { fieldErrors, message: ruleMessage };
	}

	const message = firstMessage(body.message) ?? firstMessage(body.error);

	return {
		fieldErrors,
		message:
			message ??
			(Object.keys(fieldErrors).length === 0
				? ANALYTICS_FALLBACK_MESSAGE
				: undefined),
	};
}

export function toAnalyticsApiError(error: unknown): AnalyticsApiError {
	if (isAxiosError(error)) {
		if (!error.response) {
			return { fieldErrors: {}, message: NETWORK_MESSAGE };
		}

		const { status, data } = error.response;

		switch (status) {
			case 400: {
				const mapped = mapAnalyticsApiError(data);
				return mapped.message === ANALYTICS_FALLBACK_MESSAGE &&
					Object.keys(mapped.fieldErrors).length === 0
					? { fieldErrors: {}, message: BAD_REQUEST_MESSAGE }
					: mapped;
			}
			case 401:
				return { fieldErrors: {}, message: SESSION_EXPIRED_MESSAGE };
			case 403:
				return { fieldErrors: {}, message: FORBIDDEN_MESSAGE };
			case 404:
				return { fieldErrors: {}, message: NOT_FOUND_MESSAGE };
			case 429:
				return { fieldErrors: {}, message: RATE_LIMITED_MESSAGE };
			default:
				return mapAnalyticsApiError(data);
		}
	}

	return { fieldErrors: {}, message: ANALYTICS_FALLBACK_MESSAGE };
}
