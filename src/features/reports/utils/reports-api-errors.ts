import { isAxiosError } from "axios";

import { NETWORK_MESSAGE } from "@/src/utils/error-default-message";

import type { ReportApiError } from "./types";

/**
 * Traducción de errores de `/api/v1/reports` (S7) a mensajes en español.
 *
 * El backend envuelve los errores como
 * `{ status:"error", data:null, message, errors:{ code, fields } }`. Se
 * prioriza el código de error para dar un mensaje propio y comprensible; si no
 * hay código conocido se respeta el mensaje del backend y, por último, un
 * mensaje de respaldo.
 */

export const REPORT_FALLBACK_MESSAGE =
	"No pudimos completar la operación con reportes. Inténtalo de nuevo.";
export const REPORT_NOT_FOUND_MESSAGE =
	"No encontramos el tipo de reporte solicitado.";
export const REPORT_EXPORT_NOT_FOUND_MESSAGE =
	"No encontramos la exportación solicitada.";
export const REPORT_EXPORT_EXPIRED_MESSAGE =
	"La exportación expiró tras el periodo de retención. Genera una nueva copia.";
export const REPORT_INVALID_FILTERS_MESSAGE =
	"Los filtros indicados no son válidos para este tipo de reporte.";
export const REPORT_RANGE_LIMIT_EXCEEDED_MESSAGE =
	"El rango de fechas supera el límite máximo permitido. Reduce el rango o aplica más filtros.";
export const REPORT_ROW_LIMIT_EXCEEDED_MESSAGE =
	"El reporte supera el límite máximo de filas permitido. Reduce el rango o aplica más filtros.";
export const REPORT_FUTURE_YEAR_NOT_ALLOWED_MESSAGE =
	"No es posible generar un reporte anual para un año futuro.";
export const OBJECT_STORAGE_NOT_CONFIGURED_MESSAGE =
	"El almacenamiento de archivos no está disponible.";
export const VALIDATION_ERROR_MESSAGE =
	"Los datos enviados no son válidos. Revisa los filtros e inténtalo de nuevo.";
export const SESSION_EXPIRED_MESSAGE =
	"Tu sesión expiró. Inicia sesión de nuevo.";
export const FORBIDDEN_MESSAGE =
	"No tienes permiso para exportar reportes en este espacio.";
export const RATE_LIMITED_MESSAGE =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND_MESSAGE = "No encontramos el recurso solicitado.";

type UnknownRecord = Record<string, unknown>;

const CODE_MESSAGES: Record<string, string> = {
	REPORT_NOT_FOUND: REPORT_NOT_FOUND_MESSAGE,
	REPORT_EXPORT_NOT_FOUND: REPORT_EXPORT_NOT_FOUND_MESSAGE,
	REPORT_EXPORT_EXPIRED: REPORT_EXPORT_EXPIRED_MESSAGE,
	REPORT_INVALID_FILTERS: REPORT_INVALID_FILTERS_MESSAGE,
	REPORT_RANGE_LIMIT_EXCEEDED: REPORT_RANGE_LIMIT_EXCEEDED_MESSAGE,
	REPORT_ROW_LIMIT_EXCEEDED: REPORT_ROW_LIMIT_EXCEEDED_MESSAGE,
	REPORT_FUTURE_YEAR_NOT_ALLOWED: REPORT_FUTURE_YEAR_NOT_ALLOWED_MESSAGE,
	OBJECT_STORAGE_NOT_CONFIGURED: OBJECT_STORAGE_NOT_CONFIGURED_MESSAGE,
	VALIDATION_ERROR: VALIDATION_ERROR_MESSAGE,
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

	if (typeof body.code === "string") {
		return body.code;
	}

	return undefined;
}

/** Cuerpo de error del backend → mensaje en español para la vista. */
export function mapReportApiError(body: unknown): ReportApiError {
	if (!isRecord(body)) {
		return { fieldErrors: {}, message: REPORT_FALLBACK_MESSAGE };
	}

	const code = extractCode(body);
	const codedMessage = code ? CODE_MESSAGES[code] : undefined;

	if (codedMessage) {
		return { fieldErrors: {}, message: codedMessage };
	}

	const general = firstMessage(body.message) ?? firstMessage(body.error);

	return {
		fieldErrors: {},
		message: general ?? REPORT_FALLBACK_MESSAGE,
	};
}

function isFallback(mapped: ReportApiError): boolean {
	return mapped.message === REPORT_FALLBACK_MESSAGE;
}

/**
 * Normaliza lo que lance el servicio: un error de axios con cuerpo del backend
 * se mapea; los códigos de sesión, permiso y límite tienen mensaje propio en
 * español; sin respuesta se explica la conexión.
 */
export function toReportApiError(error: unknown): ReportApiError {
	if (isAxiosError(error)) {
		if (!error.response) {
			return { fieldErrors: {}, message: NETWORK_MESSAGE };
		}

		const { status, data } = error.response;

		if (status === 401) {
			return { fieldErrors: {}, message: SESSION_EXPIRED_MESSAGE };
		}

		if (status === 403) {
			return { fieldErrors: {}, message: FORBIDDEN_MESSAGE };
		}

		if (status === 429) {
			return { fieldErrors: {}, message: RATE_LIMITED_MESSAGE };
		}

		const mapped = mapReportApiError(data);

		if (!isFallback(mapped)) {
			return mapped;
		}

		if (status === 400) {
			return { fieldErrors: {}, message: VALIDATION_ERROR_MESSAGE };
		}

		if (status === 404) {
			return { fieldErrors: {}, message: NOT_FOUND_MESSAGE };
		}

		return mapped;
	}

	return mapReportApiError(error);
}
