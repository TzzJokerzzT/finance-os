import * as v from "valibot";

import {
	isNotFutureDate,
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";

import { CREATE_TRANSACTION_TYPES, TRANSACTION_STATUSES } from "./constants";

/**
 * Schemas de los formularios de movimientos.
 *
 * El formulario trabaja con texto (separadores de miles y fechas `YYYY-MM-DD`);
 * aquí se valida en español y en `transaction-payload.ts` se traduce al
 * contrato exacto de la API (S11). Los helpers de enteros y fechas se reutilizan
 * del slice de cuentas para no duplicar reglas.
 */

export const TRANSACTION_DESCRIPTION_MAX_LENGTH = 240;
export const TRANSACTION_REASON_MIN_LENGTH = 2;
export const TRANSACTION_REASON_MAX_LENGTH = 240;
export const MAX_TRANSACTION_AMOUNT = 999_999_999_999;

const MAX_AMOUNT_TEXT = "999.999.999.999";

const optionalTrimmedString = v.optional(
	v.pipe(v.string("Escribe un valor válido."), v.trim()),
	"",
);

const accountIdSchema = v.pipe(
	v.string("Selecciona una cuenta."),
	v.trim(),
	v.nonEmpty("Selecciona una cuenta."),
);

const categoryIdSchema = v.optional(
	v.pipe(v.string("Selecciona una categoría."), v.trim()),
	"",
);

const destinationAccountIdSchema = v.optional(
	v.pipe(v.string("Selecciona la cuenta de destino."), v.trim()),
	"",
);

const amountSchema = v.pipe(
	v.string("Escribe el monto como un número entero, por ejemplo 1.500.000."),
	v.trim(),
	v.check(
		(value) => parseIntegerInput(value) !== null,
		"Escribe el monto como un número entero, por ejemplo 1.500.000.",
	),
	v.check((value) => {
		const parsed = parseIntegerInput(value);

		return parsed !== null && parsed > 0;
	}, "El monto debe ser un número entero mayor que cero."),
	v.check((value) => {
		const parsed = parseIntegerInput(value);

		return parsed === null || parsed <= MAX_TRANSACTION_AMOUNT;
	}, `El monto no puede superar ${MAX_AMOUNT_TEXT}.`),
);

const targetBalanceSchema = v.pipe(
	v.string(
		"Escribe el saldo objetivo como un número entero, por ejemplo 1.500.000.",
	),
	v.trim(),
	v.check(
		(value) => parseIntegerInput(value) !== null,
		"Escribe el saldo objetivo como un número entero, por ejemplo 1.500.000.",
	),
	v.check((value) => {
		const parsed = parseIntegerInput(value);

		return parsed === null || Math.abs(parsed) <= MAX_TRANSACTION_AMOUNT;
	}, `El saldo objetivo debe estar entre -${MAX_AMOUNT_TEXT} y ${MAX_AMOUNT_TEXT}.`),
);

const occurredAtSchema = v.pipe(
	v.string("Escribe una fecha válida."),
	v.trim(),
	v.check(
		(value) => parseDateOnly(value) !== null,
		"Escribe una fecha válida.",
	),
	v.check(
		(value) => parseDateOnly(value) === null || isNotFutureDate(value),
		"La fecha no puede ser futura.",
	),
);

const optionalOccurredAtSchema = v.pipe(
	optionalTrimmedString,
	v.check(
		(value) => value === "" || parseDateOnly(value) !== null,
		"Escribe una fecha válida.",
	),
	v.check(
		(value) =>
			value === "" || parseDateOnly(value) === null || isNotFutureDate(value),
		"La fecha no puede ser futura.",
	),
);

const descriptionSchema = v.pipe(
	v.string("Escribe una descripción."),
	v.trim(),
	v.nonEmpty("Escribe una descripción."),
	v.maxLength(
		TRANSACTION_DESCRIPTION_MAX_LENGTH,
		`La descripción no puede superar los ${TRANSACTION_DESCRIPTION_MAX_LENGTH} caracteres.`,
	),
);

function reasonSchema(emptyMessage: string) {
	return v.pipe(
		v.string(emptyMessage),
		v.trim(),
		v.nonEmpty(emptyMessage),
		v.minLength(
			TRANSACTION_REASON_MIN_LENGTH,
			`El motivo debe tener al menos ${TRANSACTION_REASON_MIN_LENGTH} caracteres.`,
		),
		v.maxLength(
			TRANSACTION_REASON_MAX_LENGTH,
			`El motivo no puede superar los ${TRANSACTION_REASON_MAX_LENGTH} caracteres.`,
		),
	);
}

/** Formulario de ingreso, gasto y transferencia. */
export const transactionSchema = v.pipe(
	v.object({
		type: v.picklist(
			CREATE_TRANSACTION_TYPES,
			"Selecciona un tipo de movimiento.",
		),
		accountId: accountIdSchema,
		destinationAccountId: destinationAccountIdSchema,
		categoryId: categoryIdSchema,
		amount: amountSchema,
		occurredAt: occurredAtSchema,
		description: descriptionSchema,
		notes: optionalTrimmedString,
		tags: v.optional(v.array(v.string("Escribe una etiqueta válida.")), []),
		idempotencyKey: optionalTrimmedString,
		status: v.optional(
			v.picklist(TRANSACTION_STATUSES, "Selecciona un estado válido."),
		),
	}),
	v.forward(
		v.check(
			(input) => input.type !== "TRANSFER" || input.destinationAccountId !== "",
			"Selecciona la cuenta de destino.",
		),
		["destinationAccountId"],
	),
	v.forward(
		v.check(
			(input) =>
				input.type !== "TRANSFER" ||
				input.destinationAccountId !== input.accountId,
			"La cuenta de origen y la de destino no pueden ser la misma.",
		),
		["destinationAccountId"],
	),
	v.forward(
		v.check(
			(input) => input.type === "TRANSFER" || input.categoryId !== "",
			"Selecciona una categoría.",
		),
		["categoryId"],
	),
);

const cardIdSchema = v.pipe(
	v.string("Selecciona la tarjeta de crédito."),
	v.trim(),
	v.nonEmpty("Selecciona la tarjeta de crédito."),
);

const sourceAccountIdSchema = v.pipe(
	v.string("Selecciona la cuenta de origen."),
	v.trim(),
	v.nonEmpty("Selecciona la cuenta de origen."),
);

/** Formulario «Pagar tarjeta»: tarjeta, cuenta de origen y datos del pago. */
export const cardPaymentSchema = v.object({
	cardId: cardIdSchema,
	sourceAccountId: sourceAccountIdSchema,
	amount: amountSchema,
	occurredAt: occurredAtSchema,
	description: descriptionSchema,
	notes: optionalTrimmedString,
	idempotencyKey: optionalTrimmedString,
});

/** Formulario de ajuste de saldo con justificación. */
export const adjustmentSchema = v.object({
	accountId: accountIdSchema,
	targetBalance: targetBalanceSchema,
	reason: reasonSchema("Escribe el motivo del ajuste."),
	occurredAt: optionalOccurredAtSchema,
	idempotencyKey: optionalTrimmedString,
});

/** Formulario de reversión con motivo. */
export const reverseTransactionSchema = v.object({
	reason: reasonSchema("Escribe el motivo de la reversión."),
	idempotencyKey: optionalTrimmedString,
});
