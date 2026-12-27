import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";
import { dateOnlyToStartOfDayInstant } from "@/src/utils/zoned-date";

import type {
	CreateGoalContributionPayload,
	CreateGoalWithdrawalPayload,
	CreateSavingsGoalPayload,
	GoalContributionFormValues,
	GoalWithdrawalFormValues,
	SavingsGoalFormValues,
	UpdateSavingsGoalPayload,
} from "./types";

function optionalText(value: string): string | undefined {
	const trimmed = value.trim();

	return trimmed ? trimmed : undefined;
}

function requiredInteger(value: string): number {
	return parseIntegerInput(value.replace(/\s+/g, "")) ?? 0;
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

function normalizedDescription(value: string): string | null {
	const trimmed = value.trim();

	return trimmed ? trimmed : null;
}

function normalizedDate(value: string, timeZone?: string): string | null {
	return optionalIsoDate(value, timeZone) ?? null;
}

/** Valores del formulario → cuerpo exacto de `POST /api/v1/savings-goals` (S6). */
export function toCreateSavingsGoalPayload(
	values: SavingsGoalFormValues,
	timeZone?: string,
): CreateSavingsGoalPayload {
	const payload: CreateSavingsGoalPayload = {
		accountId: values.accountId.trim(),
		name: values.name.trim(),
		targetAmount: requiredInteger(values.targetAmount),
		priority: values.priority,
	};

	const description = optionalText(values.description);
	if (description) {
		payload.description = description;
	}

	const targetDate = optionalIsoDate(values.targetDate, timeZone);
	if (targetDate) {
		payload.targetDate = targetDate;
	}

	return payload;
}

/**
 * Valores del formulario → cuerpo parcial de `PATCH /api/v1/savings-goals/{id}`.
 *
 * Con `original` se omiten los campos que no cambiaron. El acumulado nunca se
 * envía: lo derivan los aportes reales (S6).
 */
export function toUpdateSavingsGoalPayload(
	values: SavingsGoalFormValues,
	original?: SavingsGoalFormValues,
	timeZone?: string,
): UpdateSavingsGoalPayload {
	const payload: UpdateSavingsGoalPayload = {};

	const name = values.name.trim();
	if (!original || name !== original.name.trim()) {
		payload.name = name;
	}

	const description = normalizedDescription(values.description);
	if (
		!original ||
		description !== normalizedDescription(original.description)
	) {
		payload.description = description;
	}

	const targetAmount = requiredInteger(values.targetAmount);
	const originalTargetAmount = original
		? requiredInteger(original.targetAmount)
		: undefined;
	if (!original || targetAmount !== originalTargetAmount) {
		payload.targetAmount = targetAmount;
	}

	const targetDate = normalizedDate(values.targetDate, timeZone);
	if (
		!original ||
		targetDate !== normalizedDate(original.targetDate, timeZone)
	) {
		payload.targetDate = targetDate;
	}

	if (!original || values.priority !== original.priority) {
		payload.priority = values.priority;
	}

	if (
		values.status !== undefined &&
		(!original || values.status !== original.status)
	) {
		payload.status = values.status;
	}

	return payload;
}

/**
 * Valores del formulario → cuerpo de
 * `POST /api/v1/savings-goals/{id}/contributions` (S6).
 */
export function toCreateGoalContributionPayload(
	values: GoalContributionFormValues,
	timeZone?: string,
): CreateGoalContributionPayload {
	const payload: CreateGoalContributionPayload = {
		amount: requiredInteger(values.amount),
		occurredAt: isoDate(values.occurredAt, timeZone),
	};

	const sourceAccountId = optionalText(values.accountId);
	if (sourceAccountId) {
		payload.sourceAccountId = sourceAccountId;
	}

	const transactionId = optionalText(values.transactionId ?? "");
	if (transactionId) {
		payload.transactionId = transactionId;
	}

	const notes = optionalText(values.notes);
	if (notes) {
		payload.notes = notes;
	}

	const idempotencyKey = optionalText(values.idempotencyKey ?? "");
	if (idempotencyKey) {
		payload.idempotencyKey = idempotencyKey;
	}

	return payload;
}

/**
 * Valores del formulario → cuerpo de
 * `POST /api/v1/savings-goals/{id}/withdrawals` (S6).
 */
export function toCreateGoalWithdrawalPayload(
	values: GoalWithdrawalFormValues,
	timeZone?: string,
): CreateGoalWithdrawalPayload {
	const payload: CreateGoalWithdrawalPayload = {
		amount: requiredInteger(values.amount),
		occurredAt: isoDate(values.occurredAt, timeZone),
	};

	const destinationAccountId = optionalText(values.destinationAccountId);
	if (destinationAccountId) {
		payload.destinationAccountId = destinationAccountId;
	}

	const notes = optionalText(values.notes);
	if (notes) {
		payload.notes = notes;
	}

	const idempotencyKey = optionalText(values.idempotencyKey ?? "");
	if (idempotencyKey) {
		payload.idempotencyKey = idempotencyKey;
	}

	return payload;
}

function parseGoalDate(value: string): Date | null {
	const trimmed = value.trim();

	if (!trimmed) {
		return null;
	}

	const datePart = /^\d{4}-\d{2}-\d{2}/.test(trimmed)
		? trimmed.slice(0, 10)
		: trimmed;

	return parseDateOnly(datePart);
}

/** Días restantes hasta la fecha objetivo (negativo si ya pasó), o `null`. */
export function daysRemaining(
	targetDate: string,
	now: Date = new Date(),
): number | null {
	const target = parseGoalDate(targetDate);

	if (!target) {
		return null;
	}

	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

	return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** Meses restantes redondeados hacia arriba, o `null` si la fecha no es válida. */
export function monthsRemaining(
	targetDate: string,
	now: Date = new Date(),
): number | null {
	const target = parseGoalDate(targetDate);

	if (!target) {
		return null;
	}

	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

	if (target.getTime() <= today.getTime()) {
		return 0;
	}

	const months =
		(target.getFullYear() - today.getFullYear()) * 12 +
		(target.getMonth() - today.getMonth()) +
		(target.getDate() > today.getDate() ? 1 : 0);

	return Math.max(months, 0);
}

/**
 * Aporte mensual sugerido para cubrir el restante en los meses que faltan.
 * Devuelve `null` si la fecha no es válida o ya no hay plazo.
 */
export function suggestedMonthlyContribution(
	remainingAmount: number,
	targetDate: string,
	now: Date = new Date(),
): number | null {
	const months = monthsRemaining(targetDate, now);

	if (months === null) {
		return null;
	}

	if (remainingAmount <= 0) {
		return 0;
	}

	if (months <= 0) {
		return null;
	}

	return Math.ceil(remainingAmount / months);
}

/** Claves de idempotencia pendientes por operación de meta hasta que tenga éxito. */
const pendingOperationKeys = new Map<string, string>();

function createGoalIdempotencyKey(): string {
	if (
		typeof crypto !== "undefined" &&
		typeof crypto.randomUUID === "function"
	) {
		return crypto.randomUUID();
	}

	return `goal-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Garantiza una clave de idempotencia estable para la operación (`scope`, p.
 * ej. `contribution:goal_1`): respeta la del llamador o reutiliza la pendiente
 * del scope hasta que la operación se complete.
 */
export function resolveGoalIdempotencyKey(
	scope: string,
	provided?: string | null,
): string {
	const trimmed = provided?.trim();

	if (trimmed) {
		return trimmed;
	}

	const existing = pendingOperationKeys.get(scope);

	if (existing) {
		return existing;
	}

	const created = createGoalIdempotencyKey();
	pendingOperationKeys.set(scope, created);

	return created;
}

/** Libera la clave pendiente del scope una vez confirmada la operación. */
export function clearGoalIdempotencyKey(scope: string): void {
	pendingOperationKeys.delete(scope);
}
