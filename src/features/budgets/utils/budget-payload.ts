import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";
import {
	dateOnlyToEndOfDayInstant,
	dateOnlyToStartOfDayInstant,
} from "@/src/utils/zoned-date";

import type {
	BudgetFormValues,
	CreateBudgetPayload,
	UpdateBudgetPayload,
} from "./types";

function parseAmountInput(raw: string): number {
	return parseIntegerInput(raw.replace(/\s+/g, "")) ?? 0;
}

function isoDate(value: string, timeZone?: string): string {
	const trimmed = value.trim();

	if (!trimmed) {
		return "";
	}

	if (parseDateOnly(trimmed)) {
		return dateOnlyToStartOfDayInstant(trimmed, timeZone) ?? "";
	}

	const parsed = new Date(trimmed);

	return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

/**
 * Fecha de fin inclusiva: una fecha AAAA-MM-DD se envía al final del día en la
 * zona del espacio para que el último día quede dentro del rango.
 */
function isoEndOfDayDate(value: string, timeZone?: string): string {
	const trimmed = value.trim();

	if (!trimmed) {
		return "";
	}

	if (parseDateOnly(trimmed)) {
		return dateOnlyToEndOfDayInstant(trimmed, timeZone) ?? "";
	}

	const parsed = new Date(trimmed);

	return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

/**
 * Normaliza los umbrales: enteros entre 1 y 500, sin duplicados y en orden
 * ascendente. Una lista vacía equivale a no enviarlos para usar el defecto.
 */
export function normalizeAlertThresholds(
	thresholds?: number[],
): number[] | undefined {
	if (!thresholds || thresholds.length === 0) {
		return undefined;
	}

	const unique = new Set(
		thresholds.filter(
			(value) => Number.isInteger(value) && value >= 1 && value <= 500,
		),
	);

	if (unique.size === 0) {
		return undefined;
	}

	return [...unique].sort((a, b) => a - b);
}

function sameThresholds(a?: number[], b?: number[]): boolean {
	const left = normalizeAlertThresholds(a) ?? [];
	const right = normalizeAlertThresholds(b) ?? [];

	return (
		left.length === right.length &&
		left.every((value, index) => value === right[index])
	);
}

/** Valores del formulario → cuerpo exacto de `POST /api/v1/budgets`. */
export function toCreateBudgetPayload(
	values: BudgetFormValues,
	timeZone?: string,
): CreateBudgetPayload {
	const payload: CreateBudgetPayload = {
		categoryId: values.categoryId.trim(),
		name: values.name.trim(),
		periodType: values.periodType,
		startDate: isoDate(values.startDate, timeZone),
		endDate: isoEndOfDayDate(values.endDate, timeZone),
		limitAmount: parseAmountInput(values.limitAmount),
		rolloverEnabled: values.rolloverEnabled,
		allowNegativeRollover: values.allowNegativeRollover,
	};

	const alertThresholds = normalizeAlertThresholds(values.alertThresholds);

	if (alertThresholds) {
		payload.alertThresholds = alertThresholds;
	}

	return payload;
}

/**
 * Valores del formulario → cuerpo parcial de `PATCH /api/v1/budgets/{id}`.
 *
 * Con `original` se omiten los campos que no cambiaron; sin él se envían todos
 * los campos editables por el PATCH (S10 no permite editar categoría ni
 * periodo).
 */
export function toUpdateBudgetPayload(
	values: BudgetFormValues,
	original?: BudgetFormValues,
): UpdateBudgetPayload {
	const payload: UpdateBudgetPayload = {};

	const name = values.name.trim();
	if (!original || name !== original.name.trim()) {
		payload.name = name;
	}

	const limitAmount = parseAmountInput(values.limitAmount);
	if (!original || limitAmount !== parseAmountInput(original.limitAmount)) {
		payload.limitAmount = limitAmount;
	}

	if (!original || values.rolloverEnabled !== original.rolloverEnabled) {
		payload.rolloverEnabled = values.rolloverEnabled;
	}

	if (
		!original ||
		values.allowNegativeRollover !== original.allowNegativeRollover
	) {
		payload.allowNegativeRollover = values.allowNegativeRollover;
	}

	if (
		values.alertThresholds !== undefined &&
		(!original ||
			!sameThresholds(values.alertThresholds, original.alertThresholds))
	) {
		payload.alertThresholds =
			normalizeAlertThresholds(values.alertThresholds) ?? [];
	}

	return payload;
}
