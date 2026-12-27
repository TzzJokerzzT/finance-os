import { dateOnlyToStartOfDayInstant } from "@/src/utils/zoned-date";

import { parseDateOnly, parseIntegerInput } from "./account-schema";
import type {
	AccountFormValues,
	CreateAccountPayload,
	UpdateAccountPayload,
} from "./types";

function optionalText(value: string): string | undefined {
	const trimmed = value.trim();

	return trimmed ? trimmed : undefined;
}

function optionalInteger(value: string): number | undefined {
	if (!value.trim()) {
		return undefined;
	}

	return parseIntegerInput(value) ?? undefined;
}

function optionalIsoDate(value: string, timeZone?: string): string | undefined {
	const trimmed = value.trim();

	if (!trimmed) {
		return undefined;
	}

	if (parseDateOnly(trimmed)) {
		return dateOnlyToStartOfDayInstant(trimmed, timeZone) ?? undefined;
	}

	const parsed = new Date(trimmed);

	return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/** Agrega los campos de tarjeta solo si el tipo los usa y vienen con valor. */
function assignCreditCardFields(
	payload: CreateAccountPayload | UpdateAccountPayload,
	values: AccountFormValues,
) {
	if (values.type !== "CREDIT_CARD") {
		return;
	}

	const creditLimit = optionalInteger(values.creditLimit);
	if (creditLimit !== undefined) {
		payload.creditLimit = creditLimit;
	}

	const billingDay = optionalInteger(values.billingDay);
	if (billingDay !== undefined) {
		payload.billingDay = billingDay;
	}

	const paymentDueDay = optionalInteger(values.paymentDueDay);
	if (paymentDueDay !== undefined) {
		payload.paymentDueDay = paymentDueDay;
	}
}

/** Valores del formulario → cuerpo exacto de `POST /api/v1/accounts` (S3). */
export function toCreateAccountPayload(
	values: AccountFormValues,
	timeZone?: string,
): CreateAccountPayload {
	const name = optionalText(values.name);
	const payload: CreateAccountPayload = {
		name: name ?? "",
		type: values.type,
	};

	const institution = optionalText(values.institution);
	if (institution) {
		payload.institution = institution;
	}

	const currency = optionalText(values.currency);
	if (currency) {
		payload.currency = currency as CreateAccountPayload["currency"];
	}

	const initialBalance = optionalInteger(values.initialBalance);
	if (initialBalance !== undefined) {
		payload.initialBalance = initialBalance;
	}

	const openedAt = optionalIsoDate(values.openedAt, timeZone);
	if (openedAt) {
		payload.openedAt = openedAt;
	}

	assignCreditCardFields(payload, values);

	return payload;
}

/** Valores del formulario → cuerpo parcial de `PATCH /api/v1/accounts/{id}`. */
export function toUpdateAccountPayload(
	values: AccountFormValues,
): UpdateAccountPayload {
	const payload: UpdateAccountPayload = {};

	const name = optionalText(values.name);
	if (name) {
		payload.name = name;
	}

	// En un PATCH parcial, `null` borra el valor guardado; omitir la clave lo
	// dejaría intacto aunque el formulario muestre el campo vacío.
	payload.institution = optionalText(values.institution) ?? null;

	if (typeof values.isActive === "boolean") {
		payload.isActive = values.isActive;
	}

	if (values.type === "CREDIT_CARD") {
		const creditLimit = optionalInteger(values.creditLimit);
		if (creditLimit !== undefined) {
			payload.creditLimit = creditLimit;
		}

		payload.billingDay = optionalInteger(values.billingDay) ?? null;
		payload.paymentDueDay = optionalInteger(values.paymentDueDay) ?? null;
	}

	return payload;
}
