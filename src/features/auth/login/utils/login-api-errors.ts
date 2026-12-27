import { isAxiosError } from "axios";

import { IGNORED_ERROR_KEYS } from "@/src/utils/constants";
import { NETWORK_MESSAGE } from "@/src/utils/error-default-message";

import { FIELD_ALIASES } from "./constants";
import type {
	LoginApiError,
	LoginField,
	LoginFieldErrors,
	UnknownRecord,
} from "./types";

const FALLBACK_MESSAGE =
	"No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo.";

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

function resolveField(raw: unknown): LoginField | undefined {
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

/**
 * Reparte un mensaje: al campo si se reconoce, o al aviso general con la clave
 * cruda por delante para que el dato no se pierda.
 */
function addMessage(
	fieldErrors: LoginFieldErrors,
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
	fieldErrors: LoginFieldErrors,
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

/** Cuerpo de error del backend → campos + aviso general del formulario. */
export function mapLoginApiError(body: unknown): LoginApiError {
	const fieldErrors: LoginFieldErrors = {};
	const extraMessages: string[] = [];

	if (isRecord(body)) {
		collectFieldErrors(body.errors, fieldErrors, extraMessages);

		const general = firstMessage(body.message) ?? firstMessage(body.error);
		const message = [general, ...extraMessages].filter(Boolean).join(" ");

		if (message) {
			return { fieldErrors, message };
		}

		// Con errores de campo el aviso general sobra; sin nada, se explica igual.
		return {
			fieldErrors,
			message:
				Object.keys(fieldErrors).length === 0 ? FALLBACK_MESSAGE : undefined,
		};
	}

	return { fieldErrors, message: FALLBACK_MESSAGE };
}

/**
 * Normaliza lo que lance el servicio: un error de axios con cuerpo del backend
 * se mapea; sin respuesta se explica la conexión; cualquier otro error conserva
 * su mensaje (por ejemplo, la variable de entorno que falta).
 */
export function toLoginApiError(error: unknown): LoginApiError {
	if (isAxiosError(error)) {
		if (!error.response) {
			return { fieldErrors: {}, message: NETWORK_MESSAGE };
		}

		return mapLoginApiError(error.response.data);
	}

	return mapLoginApiError(error);
}
