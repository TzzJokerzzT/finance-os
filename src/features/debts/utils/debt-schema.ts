import * as v from "valibot";

import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";

import {
	DEBT_FREQUENCIES,
	DEBT_TYPES,
	INTEREST_METHODS,
	SIMULATION_STRATEGIES,
} from "./constants";
import type { DebtPaymentFormValues } from "./types";

/**
 * Schemas de los formularios de deudas, pagos y simulación.
 *
 * El formulario trabaja con texto (fechas `YYYY-MM-DD`, montos con
 * separadores de miles y tasa con coma o punto); aquí se valida en español y
 * en `debt-payload.ts` se traduce al contrato exacto de la API (S10). Los
 * helpers de enteros y fechas se reutilizan del slice de cuentas.
 */

export const DEBT_NAME_MIN_LENGTH = 2;
export const DEBT_NAME_MAX_LENGTH = 80;
export const DEBT_TOTAL_INSTALLMENTS_MAX = 600;
export const DEBT_MAX_RATE_BPS = 50000;
export const DEBT_MAX_RATE_PERCENT = 500;
export const DEBT_MAX_APPLY_AT_INSTALLMENT = 600;

const RATE_PATTERN = /^(\d+)(?:[.,](\d{1,2}))?$/;

/**
 * Convierte "19,4" o "19.4" a puntos básicos enteros (1940). Acepta hasta dos
 * decimales para que la conversión a bps sea exacta, sin punto flotante.
 */
export function parseRatePercentToBps(raw: string): number | null {
	const value = raw.trim();
	const match = RATE_PATTERN.exec(value);

	if (!match) {
		return null;
	}

	const whole = Number(match[1]);
	const fraction = (match[2] ?? "").padEnd(2, "0");
	const bps = whole * 100 + Number(fraction);

	return Number.isSafeInteger(bps) ? bps : null;
}

const optionalTrimmedString = v.optional(
	v.pipe(v.string("Escribe un valor válido."), v.trim()),
	"",
);

const requiredTrimmedString = (emptyMessage: string) =>
	v.pipe(v.string(emptyMessage), v.trim(), v.nonEmpty(emptyMessage));

const nameSchema = v.pipe(
	requiredTrimmedString("Escribe el nombre de la deuda."),
	v.minLength(
		DEBT_NAME_MIN_LENGTH,
		`El nombre de la deuda debe tener al menos ${DEBT_NAME_MIN_LENGTH} caracteres.`,
	),
	v.maxLength(
		DEBT_NAME_MAX_LENGTH,
		`El nombre de la deuda no puede superar los ${DEBT_NAME_MAX_LENGTH} caracteres.`,
	),
);

const creditorSchema = v.pipe(
	requiredTrimmedString("Escribe el acreedor de la deuda."),
	v.minLength(
		DEBT_NAME_MIN_LENGTH,
		`El acreedor debe tener al menos ${DEBT_NAME_MIN_LENGTH} caracteres.`,
	),
	v.maxLength(
		DEBT_NAME_MAX_LENGTH,
		`El acreedor no puede superar los ${DEBT_NAME_MAX_LENGTH} caracteres.`,
	),
);

const typeSchema = v.picklist(DEBT_TYPES, "Selecciona un tipo de deuda.");

const currencySchema = v.pipe(
	optionalTrimmedString,
	v.check(
		(value) => value === "" || /^[A-Z]{3}$/.test(value),
		"Escribe una moneda válida de 3 letras, por ejemplo COP.",
	),
);

const initialPrincipalSchema = v.pipe(
	v.string(
		"Escribe el capital inicial como un número entero, por ejemplo 5.000.000.",
	),
	v.trim(),
	v.check(
		(value) => parseIntegerInput(value) !== null,
		"Escribe el capital inicial como un número entero, por ejemplo 5.000.000.",
	),
	v.check((value) => {
		const parsed = parseIntegerInput(value);

		return parsed === null || parsed > 0;
	}, "El capital inicial debe ser un número entero mayor que cero."),
);

const annualRatePercentSchema = v.pipe(
	v.string("Escribe la tasa anual como un número, por ejemplo 19,4."),
	v.trim(),
	v.check(
		(value) => parseRatePercentToBps(value) !== null,
		"Escribe la tasa anual como un número, por ejemplo 19,4.",
	),
	v.check((value) => {
		const bps = parseRatePercentToBps(value);

		return bps === null || (bps >= 0 && bps <= DEBT_MAX_RATE_BPS);
	}, `La tasa anual debe estar entre 0 y ${DEBT_MAX_RATE_PERCENT} %.`),
);

const interestMethodSchema = v.picklist(
	INTEREST_METHODS,
	"Selecciona un método de interés válido.",
);

const installmentAmountSchema = v.pipe(
	optionalTrimmedString,
	v.check(
		(value) => value === "" || parseIntegerInput(value) !== null,
		"Escribe la cuota mensual como un número entero, por ejemplo 250.000.",
	),
	v.check((value) => {
		if (value === "") {
			return true;
		}

		const parsed = parseIntegerInput(value);

		return parsed === null || parsed > 0;
	}, "La cuota debe ser un número entero mayor que cero."),
);

const frequencySchema = v.picklist(
	DEBT_FREQUENCIES,
	"Selecciona una frecuencia válida.",
);

const totalInstallmentsSchema = v.pipe(
	v.string(
		`Escribe el número de cuotas como un número entero entre 1 y ${DEBT_TOTAL_INSTALLMENTS_MAX}.`,
	),
	v.trim(),
	v.check((value) => {
		const parsed = parseIntegerInput(value);

		return (
			parsed !== null && parsed >= 1 && parsed <= DEBT_TOTAL_INSTALLMENTS_MAX
		);
	}, `Escribe el número de cuotas como un número entero entre 1 y ${DEBT_TOTAL_INSTALLMENTS_MAX}.`),
);

const startDateSchema = v.pipe(
	v.string("Escribe una fecha de inicio válida."),
	v.trim(),
	v.check(
		(value) => parseDateOnly(value) !== null,
		"Escribe una fecha de inicio válida.",
	),
);

const nextDueDateSchema = v.pipe(
	optionalTrimmedString,
	v.check(
		(value) => value === "" || parseDateOnly(value) !== null,
		"Escribe una fecha de vencimiento válida.",
	),
);

/** Formulario de alta y edición de deudas. */
export const debtSchema = v.pipe(
	v.object({
		name: nameSchema,
		creditor: creditorSchema,
		type: typeSchema,
		currency: currencySchema,
		initialPrincipal: initialPrincipalSchema,
		annualRatePercent: annualRatePercentSchema,
		interestMethod: interestMethodSchema,
		installmentAmount: installmentAmountSchema,
		frequency: frequencySchema,
		totalInstallments: totalInstallmentsSchema,
		startDate: startDateSchema,
		nextDueDate: nextDueDateSchema,
		notes: optionalTrimmedString,
	}),
	v.forward(
		v.check(
			(input) =>
				input.interestMethod !== "ZERO_INTEREST" ||
				parseRatePercentToBps(input.annualRatePercent) === 0,
			"Con el método sin interés la tasa anual debe ser 0.",
		),
		["annualRatePercent"],
	),
);

export const createDebtSchema = debtSchema;

export const updateDebtSchema = debtSchema;

/** Suma el desglose del pago con enteros ya expresados como texto. */
export function computeDebtPaymentTotal(
	values: Pick<
		DebtPaymentFormValues,
		"principalAmount" | "interestAmount" | "insuranceAmount" | "feesAmount"
	>,
): number {
	return [
		values.principalAmount,
		values.interestAmount,
		values.insuranceAmount,
		values.feesAmount,
	]
		.map((raw) => parseIntegerInput(raw) ?? 0)
		.reduce((total, amount) => total + amount, 0);
}

function nonNegativeAmountSchema(message: string) {
	return v.pipe(
		v.string(message),
		v.trim(),
		v.check((value) => {
			const parsed = parseIntegerInput(value);

			return parsed !== null && parsed >= 0;
		}, message),
	);
}

const occurredAtSchema = v.pipe(
	v.string("Escribe una fecha de pago válida."),
	v.trim(),
	v.check(
		(value) => parseDateOnly(value) !== null,
		"Escribe una fecha de pago válida.",
	),
);

/** Formulario de registro de pagos con desglose. */
export const debtPaymentSchema = v.pipe(
	v.object({
		sourceAccountId: requiredTrimmedString("Selecciona una cuenta de origen."),
		principalAmount: nonNegativeAmountSchema(
			"Escribe el capital como un número entero mayor o igual a cero.",
		),
		interestAmount: nonNegativeAmountSchema(
			"Escribe el interés como un número entero mayor o igual a cero.",
		),
		insuranceAmount: nonNegativeAmountSchema(
			"Escribe el seguro como un número entero mayor o igual a cero.",
		),
		feesAmount: nonNegativeAmountSchema(
			"Escribe las comisiones como un número entero mayor o igual a cero.",
		),
		occurredAt: occurredAtSchema,
		notes: optionalTrimmedString,
		idempotencyKey: optionalTrimmedString,
	}),
	v.forward(
		v.check((input) => {
			const parsed = [
				input.principalAmount,
				input.interestAmount,
				input.insuranceAmount,
				input.feesAmount,
			].map((raw) => parseIntegerInput(raw));

			if (parsed.some((amount) => amount === null)) {
				return true;
			}

			return computeDebtPaymentTotal(input) > 0;
		}, "El desglose del pago debe sumar un total mayor que cero."),
		["principalAmount"],
	),
);

const simulationExtraSchema = (message: string) =>
	v.pipe(
		v.string(message),
		v.trim(),
		v.check((value) => {
			const parsed = parseIntegerInput(value);

			return parsed !== null && parsed >= 0;
		}, message),
	);

const applyAtInstallmentSchema = v.pipe(
	v.string(
		`La cuota de aplicación debe ser un número entero entre 1 y ${DEBT_MAX_APPLY_AT_INSTALLMENT}.`,
	),
	v.trim(),
	v.check((value) => {
		const parsed = parseIntegerInput(value);

		return (
			parsed !== null && parsed >= 1 && parsed <= DEBT_MAX_APPLY_AT_INSTALLMENT
		);
	}, `La cuota de aplicación debe ser un número entero entre 1 y ${DEBT_MAX_APPLY_AT_INSTALLMENT}.`),
);

/** Formulario del simulador de abonos extra (solo lectura). */
export const simulationSchema = v.pipe(
	v.object({
		strategy: v.picklist(
			SIMULATION_STRATEGIES,
			"Selecciona una estrategia de simulación.",
		),
		oneTimeExtraAmount: simulationExtraSchema(
			"Escribe el abono extra único como un número entero mayor o igual a cero.",
		),
		recurringExtraAmount: simulationExtraSchema(
			"Escribe el abono extra mensual como un número entero mayor o igual a cero.",
		),
		applyAtInstallment: applyAtInstallmentSchema,
	}),
	v.forward(
		v.check((input) => {
			const oneTime = parseIntegerInput(input.oneTimeExtraAmount);
			const recurring = parseIntegerInput(input.recurringExtraAmount);

			if (oneTime === null || recurring === null) {
				return true;
			}

			return oneTime > 0 || recurring > 0;
		}, "Debes indicar al menos un abono extra mayor que cero."),
		["oneTimeExtraAmount"],
	),
);
