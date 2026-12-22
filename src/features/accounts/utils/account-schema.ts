import * as v from "valibot";

import { ACCOUNT_CURRENCIES, ACCOUNT_TYPES } from "./constants";
import type { AccountFormValues } from "./types";

/**
 * Schema del formulario de alta/edición de cuentas.
 *
 * El formulario trabaja con texto (los separadores de miles se escriben a
 * mano); aquí se valida y en `account-payload.ts` se traduce al contrato de la
 * API. La institución es opcional según el backend (S3) aunque el copy la
 * nombre: se exige el nombre y se valida el resto según S3/S4.
 */

export const ACCOUNT_NAME_MAX_LENGTH = 120;
export const ACCOUNT_INSTITUTION_MAX_LENGTH = 120;
export const MAX_ACCOUNT_AMOUNT = 999_999_999_999;

const MAX_AMOUNT_TEXT = "999.999.999.999";
const INTEGER_PATTERN = /^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)$/;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Entero escrito por la persona, con separadores de miles opcionales. */
export function parseIntegerInput(raw: string): number | null {
	const value = raw.trim();

	if (!INTEGER_PATTERN.test(value)) {
		return null;
	}

	const parsed = Number(value.replace(/\./g, ""));

	return Number.isSafeInteger(parsed) ? parsed : null;
}

/** Fecha local `YYYY-MM-DD` válida del calendario, o `null`. */
export function parseDateOnly(raw: string): Date | null {
	const match = DATE_ONLY_PATTERN.exec(raw.trim());

	if (!match) {
		return null;
	}

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(year, month - 1, day);

	if (
		date.getFullYear() !== year ||
		date.getMonth() !== month - 1 ||
		date.getDate() !== day
	) {
		return null;
	}

	return date;
}

/** La fecha existe y no es posterior al día de hoy. */
export function isNotFutureDate(raw: string, now: Date = new Date()): boolean {
	const date = parseDateOnly(raw);

	if (!date) {
		return false;
	}

	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

	return date.getTime() <= today.getTime();
}

const optionalTrimmedString = v.optional(
	v.pipe(v.string("Escribe un valor válido."), v.trim()),
	"",
);

const nameSchema = v.pipe(
	v.string("Escribe el nombre de la cuenta."),
	v.trim(),
	v.nonEmpty("Escribe el nombre de la cuenta."),
	v.maxLength(
		ACCOUNT_NAME_MAX_LENGTH,
		`El nombre de la cuenta no puede superar los ${ACCOUNT_NAME_MAX_LENGTH} caracteres.`,
	),
);

const institutionSchema = v.optional(
	v.pipe(
		v.string("Escribe una institución válida."),
		v.trim(),
		v.maxLength(
			ACCOUNT_INSTITUTION_MAX_LENGTH,
			`La institución no puede superar los ${ACCOUNT_INSTITUTION_MAX_LENGTH} caracteres.`,
		),
	),
	"",
);

const typeSchema = v.picklist(ACCOUNT_TYPES, "Selecciona un tipo de cuenta.");

const currencySchema = v.picklist(ACCOUNT_CURRENCIES, "Selecciona una moneda.");

const initialBalanceSchema = v.pipe(
	optionalTrimmedString,
	v.check(
		(value) => value === "" || parseIntegerInput(value) !== null,
		"Escribe el saldo inicial como un número entero, por ejemplo 1.500.000.",
	),
	v.check((value) => {
		if (value === "") {
			return true;
		}

		const parsed = parseIntegerInput(value);

		return parsed === null || Math.abs(parsed) <= MAX_ACCOUNT_AMOUNT;
	}, `El saldo inicial debe estar entre -${MAX_AMOUNT_TEXT} y ${MAX_AMOUNT_TEXT}.`),
);

const openedAtSchema = v.pipe(
	optionalTrimmedString,
	v.check(
		(value) => value === "" || parseDateOnly(value) !== null,
		"Escribe una fecha de apertura válida.",
	),
	v.check(
		(value) =>
			value === "" || parseDateOnly(value) === null || isNotFutureDate(value),
		"La fecha de apertura no puede ser futura.",
	),
);

const isValidDay = (value: string) => {
	if (value === "") {
		return true;
	}

	const parsed = parseIntegerInput(value);

	return parsed !== null && parsed >= 1 && parsed <= 31;
};

export const accountSchema = v.pipe(
	v.object({
		name: nameSchema,
		institution: institutionSchema,
		type: typeSchema,
		currency: currencySchema,
		initialBalance: initialBalanceSchema,
		openedAt: openedAtSchema,
		creditLimit: optionalTrimmedString,
		billingDay: optionalTrimmedString,
		paymentDueDay: optionalTrimmedString,
		isActive: v.optional(v.boolean()),
	}),
	v.forward(
		v.check(
			(input: AccountFormValues) =>
				input.type !== "CREDIT_CARD" ||
				input.creditLimit === "" ||
				parseIntegerInput(input.creditLimit) !== null,
			"Escribe el cupo de crédito como un número entero, por ejemplo 5.000.000.",
		),
		["creditLimit"],
	),
	v.forward(
		v.check((input: AccountFormValues) => {
			if (input.type !== "CREDIT_CARD" || input.creditLimit === "") {
				return true;
			}

			const parsed = parseIntegerInput(input.creditLimit);

			return parsed === null || (parsed >= 0 && parsed <= MAX_ACCOUNT_AMOUNT);
		}, `El cupo de crédito debe estar entre 0 y ${MAX_AMOUNT_TEXT}.`),
		["creditLimit"],
	),
	v.forward(
		v.check(
			(input: AccountFormValues) =>
				input.type !== "CREDIT_CARD" || isValidDay(input.billingDay),
			"El día de facturación debe ser un número entero entre 1 y 31.",
		),
		["billingDay"],
	),
	v.forward(
		v.check(
			(input: AccountFormValues) =>
				input.type !== "CREDIT_CARD" || isValidDay(input.paymentDueDay),
			"El día de pago debe ser un número entero entre 1 y 31.",
		),
		["paymentDueDay"],
	),
);
