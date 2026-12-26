import { isAxiosError } from "axios";

import { NETWORK_MESSAGE } from "@/src/utils/error-default-message";

import type { NotificationApiError } from "./types";

/**
 * Traducción de errores de `/api/v1/notifications` (S5, S6): códigos
 * NOTIFICATION_NOT_FOUND e INVALID_NOTIFICATION_CONFIG, estados de sesión,
 * permiso y límite, con fallback propio.
 */

export const NOTIFICATION_FALLBACK_MESSAGE =
	"No pudimos completar la operación con las notificaciones. Inténtalo de nuevo.";
const BAD_REQUEST_MESSAGE =
	"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED_MESSAGE = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN_MESSAGE = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED_MESSAGE =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND_MESSAGE = "No encontramos la notificación solicitada.";

type UnknownRecord = Record<string, unknown>;

const CODE_RULES: Record<string, string> = {
	NOTIFICATION_NOT_FOUND: "No encontramos la notificación solicitada.",
	INVALID_NOTIFICATION_CONFIG:
		"La configuración de la alerta o notificación no es válida.",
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

export function mapNotificationApiError(body: unknown): NotificationApiError {
	if (!isRecord(body)) {
		return { fieldErrors: {}, message: NOTIFICATION_FALLBACK_MESSAGE };
	}

	const errors = body.errors;
	const fieldErrors =
		isRecord(errors) && "fields" in errors
			? collectFieldErrors(errors.fields)
			: {};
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
				? NOTIFICATION_FALLBACK_MESSAGE
				: undefined),
	};
}

export function toNotificationApiError(error: unknown): NotificationApiError {
	if (isAxiosError(error)) {
		if (!error.response) {
			return { fieldErrors: {}, message: NETWORK_MESSAGE };
		}

		const { status, data } = error.response;

		switch (status) {
			case 400: {
				const mapped = mapNotificationApiError(data);
				return mapped.message === NOTIFICATION_FALLBACK_MESSAGE &&
					Object.keys(mapped.fieldErrors).length === 0
					? { fieldErrors: {}, message: BAD_REQUEST_MESSAGE }
					: mapped;
			}
			case 401:
				return { fieldErrors: {}, message: SESSION_EXPIRED_MESSAGE };
			case 403:
				return { fieldErrors: {}, message: FORBIDDEN_MESSAGE };
			case 404: {
				const mapped = mapNotificationApiError(data);
				return mapped.message === NOTIFICATION_FALLBACK_MESSAGE
					? { fieldErrors: {}, message: NOT_FOUND_MESSAGE }
					: mapped;
			}
			case 429:
				return { fieldErrors: {}, message: RATE_LIMITED_MESSAGE };
			default:
				return mapNotificationApiError(data);
		}
	}

	return { fieldErrors: {}, message: NOTIFICATION_FALLBACK_MESSAGE };
}
