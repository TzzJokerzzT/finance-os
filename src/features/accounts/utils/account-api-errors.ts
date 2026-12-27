import { isAxiosError } from "axios";

import { IGNORED_ERROR_KEYS } from "@/src/utils/constants";
import { NETWORK_MESSAGE } from "@/src/utils/error-default-message";

import { ACCOUNT_FIELD_ALIASES } from "./constants";
import type {
	AccountApiError,
	AccountField,
	AccountFieldErrors,
} from "./types";

/**
 * Traducción de errores de `/api/v1/accounts` a lo que el formulario sabe
 * pintar: un mensaje por campo y, si sobra algo, un aviso general en español.
 *
 * El backend envuelve los errores como
 * `{ status:"error", data:null, message, errors:{ code, fields } }`. Se tolera
 * además que `fields` venga como registro o arreglo y que un campo desconocido
 * no se pierda: se suma al aviso general.
 */

export const ACCOUNT_FALLBACK_MESSAGE =
	"No pudimos guardar la cuenta. Revisa los datos e inténtalo de nuevo.";
export const ACCOUNT_DUPLICATE_NAME_MESSAGE =
	"Ya existe una cuenta con ese nombre. Usa un nombre distinto.";
const BAD_REQUEST_MESSAGE =
	"Los datos de la cuenta no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED_MESSAGE = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN_MESSAGE = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED_MESSAGE =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";

type UnknownRecord = Record<string, unknown>;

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

function resolveField(raw: unknown): AccountField | undefined {
	if (typeof raw !== "string") {
		return undefined;
	}

	const key = raw.toLowerCase().replace(/[^a-z0-9]/g, "");

	return ACCOUNT_FIELD_ALIASES[key];
}

/** Clave del error: `field`, `path` o `property`; el path puede ser arreglo. */
function errorKey(entry: UnknownRecord): unknown {
	const raw = entry.field ?? entry.path ?? entry.property;

	return Array.isArray(raw) ? raw[raw.length - 1] : raw;
}

function addMessage(
	fieldErrors: AccountFieldErrors,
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
	fieldErrors: AccountFieldErrors,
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
	fieldErrors: AccountFieldErrors,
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

/** Cuerpo de error del backend → campos + aviso general del formulario. */
export function mapAccountApiError(body: unknown): AccountApiError {
	const fieldErrors: AccountFieldErrors = {};
	const extraMessages: string[] = [];

	if (isRecord(body)) {
		collectErrors(body.errors, fieldErrors, extraMessages);

		const general = firstMessage(body.message) ?? firstMessage(body.error);
		const message = [general, ...extraMessages].filter(Boolean).join(" ");

		if (message) {
			return { fieldErrors, message };
		}

		return {
			fieldErrors,
			message:
				Object.keys(fieldErrors).length === 0
					? ACCOUNT_FALLBACK_MESSAGE
					: undefined,
		};
	}

	return { fieldErrors, message: ACCOUNT_FALLBACK_MESSAGE };
}

function mapBadRequest(data: unknown): AccountApiError {
	const mapped = mapAccountApiError(data);

	if (
		mapped.message === ACCOUNT_FALLBACK_MESSAGE &&
		Object.keys(mapped.fieldErrors).length === 0
	) {
		return { fieldErrors: {}, message: BAD_REQUEST_MESSAGE };
	}

	return mapped;
}

function mapDuplicateName(data: unknown): AccountApiError {
	const mapped = mapAccountApiError(data);

	if (mapped.fieldErrors.name) {
		return mapped;
	}

	const nameMessage =
		mapped.message && mapped.message !== ACCOUNT_FALLBACK_MESSAGE
			? mapped.message
			: ACCOUNT_DUPLICATE_NAME_MESSAGE;

	return {
		fieldErrors: { ...mapped.fieldErrors, name: nameMessage },
		message: undefined,
	};
}

/**
 * Normaliza lo que lance el servicio: un error de axios con cuerpo del backend
 * se mapea; los códigos de sesión, permiso, límite y duplicado tienen mensaje
 * propio en español; sin respuesta se explica la conexión.
 */
export function toAccountApiError(error: unknown): AccountApiError {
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
				return { fieldErrors: {}, message: FORBIDDEN_MESSAGE };
			case 409:
				return mapDuplicateName(data);
			case 429:
				return { fieldErrors: {}, message: RATE_LIMITED_MESSAGE };
			default:
				return mapAccountApiError(data);
		}
	}

	return mapAccountApiError(error);
}
