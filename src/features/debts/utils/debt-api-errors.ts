import { isAxiosError } from "axios";

import { IGNORED_ERROR_KEYS } from "@/src/utils/constants";
import { NETWORK_MESSAGE } from "@/src/utils/error-default-message";

import { FIELD_ALIASES } from "./constants";
import type { DebtApiError } from "./types";

/**
 * Traducción de errores de deudas, pagos y simulación a lo que los
 * formularios saben pintar: un mensaje por campo y, si sobra algo, un aviso
 * general en español.
 *
 * El backend envuelve los errores como
 * `{ status:"error", data:null, message, errors:{ code, fields } }`. Se tolera
 * además que `fields` venga como registro o arreglo y que un campo desconocido
 * no se pierda: se suma al aviso general.
 */

export const DEBT_FALLBACK_MESSAGE =
	"No pudimos completar la operación. Revisa los datos e inténtalo de nuevo.";
const BAD_REQUEST_MESSAGE =
	"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED_MESSAGE = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN_MESSAGE = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED_MESSAGE =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND_MESSAGE = "No encontramos el recurso solicitado.";

type UnknownRecord = Record<string, unknown>;

interface CodeRule {
	field?: string;
	message: string;
}

const CODE_RULES: Record<string, CodeRule> = {
	DEBT_NOT_FOUND: {
		message: "No encontramos la deuda solicitada.",
	},
	DEBT_INVALID_CONFIG: {
		message: "La configuración de la deuda no es válida.",
	},
	DEBT_PAYMENT_BREAKDOWN_INVALID: {
		field: "principalAmount",
		message:
			"El desglose del pago no es válido: el total debe ser mayor que cero.",
	},
	DEBT_PAYMENT_EXCEEDS_PRINCIPAL: {
		field: "principalAmount",
		message:
			"El capital del pago no puede superar el saldo pendiente de la deuda.",
	},
	DEBT_NOT_ACTIVE: {
		message: "La deuda no está activa, por lo que no admite pagos.",
	},
	ACCOUNT_INACTIVE: {
		field: "sourceAccountId",
		message: "La cuenta seleccionada está inactiva.",
	},
	ACCOUNT_FORBIDDEN: {
		field: "sourceAccountId",
		message: "No tienes permiso para usar esta cuenta en este espacio.",
	},
	CURRENCY_MISMATCH: {
		field: "sourceAccountId",
		message: "La cuenta de origen debe usar la misma moneda que la deuda.",
	},
	INVALID_MONEY_AMOUNT: {
		message:
			"Los montos del pago no son válidos. Escribe cantidades enteras mayores o iguales a cero.",
	},
	VALIDATION_ERROR: { message: BAD_REQUEST_MESSAGE },
};

function isRecord(value: unknown): value is UnknownRecord {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Primer mensaje no vacío; un arreglo aporta solo su primer mensaje. */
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

function resolveField(raw: unknown): string | undefined {
	if (typeof raw !== "string") {
		return undefined;
	}

	const key = raw.toLowerCase().replace(/[^a-z0-9]/g, "");

	return FIELD_ALIASES[key];
}

/** Clave del error: `field`, `path` o `property`; el path puede ser arreglo. */
function errorKey(entry: UnknownRecord): unknown {
	const raw = entry.field ?? entry.path ?? entry.property;

	return Array.isArray(raw) ? raw[raw.length - 1] : raw;
}

function addMessage(
	fieldErrors: Record<string, string>,
	extraMessages: string[],
	rawKey: unknown,
	message: string,
) {
	const field = resolveField(rawKey);

	if (field) {
		fieldErrors[field] ??= message;
		return;
	}

	const key = typeof rawKey === "string" ? rawKey.trim() : "";
	extraMessages.push(key ? `${key}: ${message}` : message);
}

function collectFieldErrors(
	errors: unknown,
	fieldErrors: Record<string, string>,
	extraMessages: string[],
) {
	if (Array.isArray(errors)) {
		for (const entry of errors) {
			if (!isRecord(entry)) {
				continue;
			}

			const message = firstMessage(entry.message);
			if (message) {
				addMessage(fieldErrors, extraMessages, errorKey(entry), message);
			}
		}
		return;
	}

	if (!isRecord(errors)) {
		return;
	}

	// Si el backend envía errores anidados en `errors.fields`, los procesamos ahí.
	if (isRecord(errors.fields)) {
		collectFieldErrors(errors.fields, fieldErrors, extraMessages);
	}

	for (const [key, value] of Object.entries(errors)) {
		if (key === "fields" || IGNORED_ERROR_KEYS.has(key.toLowerCase())) {
			continue;
		}

		const message = firstMessage(value);
		if (message) {
			addMessage(fieldErrors, extraMessages, key, message);
		}
	}
}

/**
 * Toma `errors.fields` si viene envuelto (`{ code, fields }`); si no, acepta
 * directamente el registro de campos. `errors.code` nunca se pinta como campo.
 */
function collectErrors(
	errors: unknown,
	fieldErrors: Record<string, string>,
	extraMessages: string[],
) {
	if (isRecord(errors) && "fields" in errors) {
		collectFieldErrors(errors.fields, fieldErrors, extraMessages);
		return;
	}

	if (isRecord(errors) && "code" in errors) {
		return;
	}

	collectFieldErrors(errors, fieldErrors, extraMessages);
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

/** Cuerpo de error del backend → campos + aviso general del formulario. */
export function mapDebtApiError(body: unknown): DebtApiError {
	const fieldErrors: Record<string, string> = {};
	const extraMessages: string[] = [];

	if (!isRecord(body)) {
		return {
			fieldErrors,
			message: DEBT_FALLBACK_MESSAGE,
		};
	}

	collectErrors(body.errors, fieldErrors, extraMessages);

	let general = firstMessage(body.message) ?? firstMessage(body.error);
	const code = extractCode(body);
	const rule = code ? CODE_RULES[code] : undefined;

	if (rule) {
		if (rule.field) {
			fieldErrors[rule.field] ??= rule.message;
		} else if (!general) {
			general = rule.message;
		}
	}

	const message = [general, ...extraMessages]
		.filter((part): part is string => Boolean(part))
		.join(" ");

	if (message) {
		return { fieldErrors, message };
	}

	return {
		fieldErrors,
		message:
			Object.keys(fieldErrors).length === 0 ? DEBT_FALLBACK_MESSAGE : undefined,
	};
}

function isFallback(mapped: DebtApiError): boolean {
	return (
		mapped.message === DEBT_FALLBACK_MESSAGE &&
		Object.keys(mapped.fieldErrors).length === 0
	);
}

function mapBadRequest(data: unknown): DebtApiError {
	const mapped = mapDebtApiError(data);

	return isFallback(mapped)
		? { fieldErrors: {}, message: BAD_REQUEST_MESSAGE }
		: mapped;
}

function mapNotFound(data: unknown): DebtApiError {
	const mapped = mapDebtApiError(data);

	return isFallback(mapped)
		? { fieldErrors: {}, message: NOT_FOUND_MESSAGE }
		: mapped;
}

function mapForbidden(data: unknown): DebtApiError {
	const mapped = mapDebtApiError(data);

	if (Object.keys(mapped.fieldErrors).length > 0) {
		return mapped;
	}

	return { fieldErrors: {}, message: FORBIDDEN_MESSAGE };
}

/**
 * Normaliza lo que lance el servicio: un error de axios con cuerpo del backend
 * se mapea; los códigos de sesión, permiso y límite tienen mensaje propio en
 * español; sin respuesta se explica la conexión.
 */
export function toDebtApiError(error: unknown): DebtApiError {
	if (isAxiosError(error)) {
		if (!error.response) {
			return { fieldErrors: {}, message: NETWORK_MESSAGE };
		}

		const { status, data } = error.response;

		switch (status) {
			case 400:
				return mapBadRequest(data);
			case 401:
				return { fieldErrors: {}, message: SESSION_EXPIRED_MESSAGE };
			case 403:
				return mapForbidden(data);
			case 404:
				return mapNotFound(data);
			case 429:
				return { fieldErrors: {}, message: RATE_LIMITED_MESSAGE };
			default:
				return mapDebtApiError(data);
		}
	}

	return mapDebtApiError(error);
}
