import { formatCop } from "@/src/components/ui/money";
import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";
import { dateOnlyToStartOfDayInstant } from "@/src/utils/zoned-date";

import { parseRatePercentToBps } from "./debt-schema";
import type {
	CreateDebtPayload,
	DebtFormValues,
	DebtPaymentFormValues,
	RegisterDebtPaymentPayload,
	SimulateExtraPaymentsPayload,
	SimulationFormValues,
	UpdateDebtPayload,
} from "./types";

function optionalText(value: string): string | undefined {
	const trimmed = value.trim();

	return trimmed ? trimmed : undefined;
}

function optionalInteger(value: string): number | undefined {
	const trimmed = value.trim();

	if (!trimmed) {
		return undefined;
	}

	return parseIntegerInput(trimmed) ?? undefined;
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

function normalizedNotes(value: string): string | null {
	const trimmed = value.trim();

	return trimmed ? trimmed : null;
}

/** Valores del formulario → cuerpo exacto de `POST /api/v1/debts` (S10). */
export function toCreateDebtPayload(
	values: DebtFormValues,
	timeZone?: string,
): CreateDebtPayload {
	const payload: CreateDebtPayload = {
		name: values.name.trim(),
		creditor: values.creditor.trim(),
		type: values.type,
		initialPrincipal: requiredInteger(values.initialPrincipal),
		annualRateBps: parseRatePercentToBps(values.annualRatePercent) ?? 0,
		interestMethod: values.interestMethod,
		frequency: values.frequency,
		totalInstallments: requiredInteger(values.totalInstallments),
		startDate: isoDate(values.startDate, timeZone),
	};

	const currency = optionalText(values.currency);
	if (currency) {
		payload.currency = currency;
	}

	const installmentAmount = optionalInteger(values.installmentAmount);
	if (installmentAmount !== undefined) {
		payload.installmentAmount = installmentAmount;
	}

	const nextDueDate = optionalIsoDate(values.nextDueDate, timeZone);
	if (nextDueDate) {
		payload.nextDueDate = nextDueDate;
	}

	const notes = optionalText(values.notes);
	if (notes) {
		payload.notes = notes;
	}

	return payload;
}

/**
 * Valores del formulario → cuerpo parcial de `PATCH /api/v1/debts/{id}`.
 *
 * El PATCH solo admite nombre, acreedor y notas (S10 no permite editar
 * capital, tasa, método, cuotas ni fechas). Con `original` se omiten los
 * campos que no cambiaron.
 */
export function toUpdateDebtPayload(
	values: DebtFormValues,
	original?: DebtFormValues,
): UpdateDebtPayload {
	const payload: UpdateDebtPayload = {};

	const name = values.name.trim();
	if (!original || name !== original.name.trim()) {
		payload.name = name;
	}

	const creditor = values.creditor.trim();
	if (!original || creditor !== original.creditor.trim()) {
		payload.creditor = creditor;
	}

	const notes = normalizedNotes(values.notes);
	if (!original || notes !== normalizedNotes(original.notes)) {
		payload.notes = notes;
	}

	return payload;
}

/** Valores del formulario → cuerpo de `POST /api/v1/debts/{id}/payments`. */
export function toRegisterDebtPaymentPayload(
	values: DebtPaymentFormValues,
	timeZone?: string,
): RegisterDebtPaymentPayload {
	const payload: RegisterDebtPaymentPayload = {
		sourceAccountId: values.sourceAccountId.trim(),
		principalAmount: requiredInteger(values.principalAmount),
		interestAmount: requiredInteger(values.interestAmount),
		insuranceAmount: requiredInteger(values.insuranceAmount),
		feesAmount: requiredInteger(values.feesAmount),
		occurredAt: isoDate(values.occurredAt, timeZone),
	};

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

/** Valores del formulario → cuerpo de `POST /api/v1/debts/{id}/simulate`. */
export function toSimulateExtraPaymentsPayload(
	values: SimulationFormValues,
): SimulateExtraPaymentsPayload {
	return {
		strategy: values.strategy,
		oneTimeExtraAmount: requiredInteger(values.oneTimeExtraAmount),
		recurringExtraAmount: requiredInteger(values.recurringExtraAmount),
		applyAtInstallment: requiredInteger(values.applyAtInstallment),
	};
}

/** Puntos básicos (1940) → porcentaje legible ("19,4"). */
export function formatBpsToPercent(bps: number): string {
	const sign = bps < 0 ? "-" : "";
	const absolute = Math.abs(Math.trunc(bps));
	const whole = Math.floor(absolute / 100);
	const fraction = absolute % 100;

	if (fraction === 0) {
		return `${sign}${whole}`;
	}

	const decimals = String(fraction).padStart(2, "0").replace(/0$/, "");

	return `${sign}${whole},${decimals}`;
}

/** Importe de deuda en pesos colombianos con el formato compartido. */
export function formatDebtTotal(amount: number): string {
	return formatCop(amount);
}
