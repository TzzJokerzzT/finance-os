import * as v from "valibot";

import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";

import { BUDGET_MINIMUM_AMOUNT, BUDGET_PERIOD_TYPES } from "./constants";

/**
 * Schema del formulario de alta y edición de presupuestos.
 *
 * El formulario trabaja con texto (fechas `YYYY-MM-DD` y monto con
 * separadores de miles); aquí se valida en español y en `budget-payload.ts` se
 * traduce al contrato exacto de la API (S10). Los helpers de enteros y fechas
 * se reutilizan del slice de cuentas para no duplicar reglas.
 */

export const BUDGET_NAME_MIN_LENGTH = 2;
export const BUDGET_NAME_MAX_LENGTH = 80;

function parseAmountInput(raw: string): number | null {
	return parseIntegerInput(raw.replace(/\s+/g, ""));
}

const categoryIdSchema = v.pipe(
	v.string("Selecciona una categoría."),
	v.trim(),
	v.nonEmpty("Selecciona una categoría."),
);

const nameSchema = v.pipe(
	v.string("Escribe el nombre del presupuesto."),
	v.trim(),
	v.nonEmpty("Escribe el nombre del presupuesto."),
	v.minLength(
		BUDGET_NAME_MIN_LENGTH,
		`El nombre del presupuesto debe tener al menos ${BUDGET_NAME_MIN_LENGTH} caracteres.`,
	),
	v.maxLength(
		BUDGET_NAME_MAX_LENGTH,
		`El nombre del presupuesto no puede superar los ${BUDGET_NAME_MAX_LENGTH} caracteres.`,
	),
);

const periodTypeSchema = v.picklist(
	BUDGET_PERIOD_TYPES,
	"Selecciona un periodo válido.",
);

const startDateSchema = v.pipe(
	v.string("Escribe una fecha de inicio válida."),
	v.trim(),
	v.check(
		(value) => parseDateOnly(value) !== null,
		"Escribe una fecha de inicio válida.",
	),
);

const endDateSchema = v.pipe(
	v.string("Escribe una fecha de fin válida."),
	v.trim(),
	v.check(
		(value) => parseDateOnly(value) !== null,
		"Escribe una fecha de fin válida.",
	),
);

const limitAmountSchema = v.pipe(
	v.string(
		"Escribe el monto asignado como un número entero, por ejemplo 1.500.000.",
	),
	v.trim(),
	v.check(
		(value) => parseAmountInput(value) !== null,
		"Escribe el monto asignado como un número entero, por ejemplo 1.500.000.",
	),
	v.check((value) => {
		const parsed = parseAmountInput(value);

		return parsed === null || parsed >= BUDGET_MINIMUM_AMOUNT;
	}, "El monto asignado debe ser de al menos $10.000."),
);

const alertThresholdSchema = v.pipe(
	v.number("Cada umbral debe ser un número entero entre 1 y 500."),
	v.integer("Cada umbral debe ser un número entero entre 1 y 500."),
	v.minValue(1, "Cada umbral debe ser un número entero entre 1 y 500."),
	v.maxValue(500, "Cada umbral debe ser un número entero entre 1 y 500."),
);

/** Formulario de alta y edición de presupuestos. */
export const budgetSchema = v.pipe(
	v.object({
		categoryId: categoryIdSchema,
		name: nameSchema,
		periodType: periodTypeSchema,
		startDate: startDateSchema,
		endDate: endDateSchema,
		limitAmount: limitAmountSchema,
		rolloverEnabled: v.optional(
			v.boolean("Indica si el presupuesto arrastra saldo."),
			false,
		),
		allowNegativeRollover: v.optional(
			v.boolean("Indica si el presupuesto permite arrastrar sobregiro."),
			false,
		),
		alertThresholds: v.optional(
			v.array(alertThresholdSchema, "Escribe una lista de umbrales válida."),
		),
	}),
	v.forward(
		v.check((input) => {
			const start = parseDateOnly(input.startDate);
			const end = parseDateOnly(input.endDate);

			if (!start || !end) {
				return true;
			}

			return end.getTime() >= start.getTime();
		}, "La fecha de fin no puede ser anterior a la fecha de inicio."),
		["endDate"],
	),
);

export const createBudgetSchema = budgetSchema;

export const updateBudgetSchema = budgetSchema;
