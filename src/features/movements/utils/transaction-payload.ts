import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";
import { dateOnlyToStartOfDayInstant } from "@/src/utils/zoned-date";

import type {
	AdjustBalancePayload,
	AdjustmentFormValues,
	CardPaymentFormValues,
	CreateCreditCardPaymentPayload,
	CreateCreditCardPurchasePayload,
	CreateTransactionPayload,
	ReverseTransactionFormValues,
	ReverseTransactionPayload,
	TransactionFormValues,
	UpdateDraftPayload,
} from "./types";

function optionalText(value: string): string | undefined {
	const trimmed = value.trim();

	return trimmed ? trimmed : undefined;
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

function requiredInteger(value: string): number {
	return parseIntegerInput(value) ?? 0;
}

/** Valores del formulario → cuerpo exacto de `POST /api/v1/transactions`. */
export function toCreateTransactionPayload(
	values: TransactionFormValues,
	timeZone?: string,
): CreateTransactionPayload {
	const payload: CreateTransactionPayload = {
		type: values.type,
		accountId: values.accountId.trim(),
		amount: requiredInteger(values.amount),
		occurredAt: optionalIsoDate(values.occurredAt, timeZone) ?? "",
		description: values.description.trim(),
	};

	if (values.status) {
		payload.status = values.status;
	}

	const destinationAccountId = optionalText(values.destinationAccountId);
	if (values.type === "TRANSFER" && destinationAccountId) {
		payload.destinationAccountId = destinationAccountId;
	}

	const categoryId = optionalText(values.categoryId);
	if (values.type !== "TRANSFER" && categoryId) {
		payload.categoryId = categoryId;
	}

	const notes = optionalText(values.notes);
	if (notes) {
		payload.notes = notes;
	}

	if (values.tags && values.tags.length > 0) {
		payload.tags = values.tags;
	}

	const idempotencyKey = optionalText(values.idempotencyKey ?? "");
	if (idempotencyKey) {
		payload.idempotencyKey = idempotencyKey;
	}

	return payload;
}

/** Valores del formulario → cuerpo parcial de `PATCH /api/v1/transactions/{id}`. */
export function toUpdateDraftPayload(
	values: TransactionFormValues,
	timeZone?: string,
): UpdateDraftPayload {
	const payload: UpdateDraftPayload = {
		accountId: values.accountId.trim(),
		amount: requiredInteger(values.amount),
		occurredAt: optionalIsoDate(values.occurredAt, timeZone) ?? "",
		description: values.description.trim(),
	};

	const destinationAccountId = optionalText(values.destinationAccountId);
	if (values.type === "TRANSFER" && destinationAccountId) {
		payload.destinationAccountId = destinationAccountId;
	}

	const categoryId = optionalText(values.categoryId);
	if (values.type !== "TRANSFER" && categoryId) {
		payload.categoryId = categoryId;
	}

	payload.notes = optionalText(values.notes) ?? null;
	payload.tags = values.tags ?? [];

	return payload;
}

/** Valores del formulario → cuerpo de `POST /api/v1/transactions/{id}/reverse`. */
export function toReverseTransactionPayload(
	values: ReverseTransactionFormValues,
): ReverseTransactionPayload {
	const payload: ReverseTransactionPayload = {
		reason: values.reason.trim(),
	};

	const idempotencyKey = optionalText(values.idempotencyKey ?? "");
	if (idempotencyKey) {
		payload.idempotencyKey = idempotencyKey;
	}

	return payload;
}

/** Valores del formulario → cuerpo de `POST /api/v1/accounts/{id}/adjust`. */
export function toAdjustBalancePayload(
	values: AdjustmentFormValues,
	timeZone?: string,
): AdjustBalancePayload {
	const payload: AdjustBalancePayload = {
		targetBalance: requiredInteger(values.targetBalance),
		reason: values.reason.trim(),
	};

	const occurredAt = optionalIsoDate(values.occurredAt, timeZone);
	if (occurredAt) {
		payload.occurredAt = occurredAt;
	}

	const idempotencyKey = optionalText(values.idempotencyKey ?? "");
	if (idempotencyKey) {
		payload.idempotencyKey = idempotencyKey;
	}

	return payload;
}

/** Valores del formulario → cuerpo de compra con tarjeta de crédito. */
export function toCreateCreditCardPurchasePayload(
	values: TransactionFormValues,
	timeZone?: string,
): CreateCreditCardPurchasePayload {
	const payload: CreateCreditCardPurchasePayload = {
		categoryId: values.categoryId.trim(),
		amount: requiredInteger(values.amount),
		occurredAt: optionalIsoDate(values.occurredAt, timeZone) ?? "",
		description: values.description.trim(),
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

/** Valores del formulario → cuerpo de pago de tarjeta de crédito. */
export function toCreateCreditCardPaymentPayload(
	values: CardPaymentFormValues,
	timeZone?: string,
): CreateCreditCardPaymentPayload {
	const payload: CreateCreditCardPaymentPayload = {
		sourceAccountId: values.sourceAccountId.trim(),
		amount: requiredInteger(values.amount),
		occurredAt: optionalIsoDate(values.occurredAt, timeZone) ?? "",
		description: values.description.trim(),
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
