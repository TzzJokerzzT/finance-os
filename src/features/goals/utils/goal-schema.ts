import * as v from "valibot";

import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";

import { GOAL_PRIORITIES, GOAL_STATUSES } from "./constants";

/**
 * Schemas de los formularios de metas de ahorro, aportes y retiros.
 *
 * El formulario trabaja con texto (fechas `YYYY-MM-DD`, montos con
 * separadores de miles); aquí se valida en español y en `goal-payload.ts` se
 * traduce al contrato exacto de la API (S6). Los helpers de enteros y fechas
 * se reutilizan del slice de cuentas.
 */

export const GOAL_NAME_MIN_LENGTH = 2;
export const GOAL_NAME_MAX_LENGTH = 80;

const optionalTrimmedString = v.optional(
	v.pipe(v.string("Escribe un valor válido."), v.trim()),
	"",
);

const requiredTrimmedString = (emptyMessage: string) =>
	v.pipe(v.string(emptyMessage), v.trim(), v.nonEmpty(emptyMessage));

const nameSchema = v.pipe(
	v.string("Escribe el nombre de la meta."),
	v.trim(),
	v.nonEmpty("Escribe el nombre de la meta."),
	v.minLength(
		GOAL_NAME_MIN_LENGTH,
		`El nombre de la meta debe tener al menos ${GOAL_NAME_MIN_LENGTH} caracteres.`,
	),
	v.maxLength(
		GOAL_NAME_MAX_LENGTH,
		`El nombre de la meta no puede superar los ${GOAL_NAME_MAX_LENGTH} caracteres.`,
	),
);

const targetAmountSchema = v.pipe(
	v.string(
		"Escribe el monto objetivo como un número entero, por ejemplo 5.000.000.",
	),
	v.trim(),
	v.check(
		(value) => parseIntegerInput(value) !== null,
		"Escribe el monto objetivo como un número entero, por ejemplo 5.000.000.",
	),
	v.check((value) => {
		const parsed = parseIntegerInput(value);

		return parsed === null || parsed > 0;
	}, "El monto objetivo debe ser un número entero mayor que cero."),
);

const targetDateSchema = v.pipe(
	optionalTrimmedString,
	v.check(
		(value) => value === "" || parseDateOnly(value) !== null,
		"Escribe una fecha objetivo válida.",
	),
);

const prioritySchema = v.picklist(
	GOAL_PRIORITIES,
	"Selecciona una prioridad válida.",
);

const statusSchema = v.picklist(GOAL_STATUSES, "Selecciona un estado válido.");

const goalBaseFields = {
	name: nameSchema,
	description: optionalTrimmedString,
	targetAmount: targetAmountSchema,
	targetDate: targetDateSchema,
	priority: prioritySchema,
	accountId: optionalTrimmedString,
	status: v.optional(statusSchema),
};

/** Formulario de alta de meta: la cuenta asociada es obligatoria. */
export const createGoalSchema = v.object({
	...goalBaseFields,
	accountId: requiredTrimmedString("Selecciona una cuenta asociada."),
});

/** Formulario de edición: la cuenta asociada no viaja en el PATCH (S6). */
export const updateGoalSchema = v.object(goalBaseFields);

export const goalSchema = createGoalSchema;

function positiveAmountSchema(
	fieldLabel: string,
	example: string,
): v.GenericSchema<string, string> {
	const formatMessage = `Escribe el monto ${fieldLabel} como un número entero, por ejemplo ${example}.`;

	return v.pipe(
		v.string(formatMessage),
		v.trim(),
		v.check((value) => parseIntegerInput(value) !== null, formatMessage),
		v.check((value) => {
			const parsed = parseIntegerInput(value);

			return parsed === null || parsed > 0;
		}, `El monto ${fieldLabel} debe ser un número entero mayor que cero.`),
	);
}

/** Formulario de registro de aportes a una meta. */
export const goalContributionSchema = v.object({
	accountId: requiredTrimmedString("Selecciona una cuenta de origen."),
	amount: positiveAmountSchema("del aporte", "200.000"),
	occurredAt: v.pipe(
		v.string("Escribe una fecha de aporte válida."),
		v.trim(),
		v.check(
			(value) => parseDateOnly(value) !== null,
			"Escribe una fecha de aporte válida.",
		),
	),
	notes: optionalTrimmedString,
	transactionId: optionalTrimmedString,
	idempotencyKey: optionalTrimmedString,
});

/** Formulario de retiro de una meta. */
export const goalWithdrawalSchema = v.object({
	amount: positiveAmountSchema("del retiro", "200.000"),
	destinationAccountId: optionalTrimmedString,
	occurredAt: v.pipe(
		v.string("Escribe una fecha de retiro válida."),
		v.trim(),
		v.check(
			(value) => parseDateOnly(value) !== null,
			"Escribe una fecha de retiro válida.",
		),
	),
	notes: optionalTrimmedString,
	idempotencyKey: optionalTrimmedString,
});
