import {
	parseDateOnly,
	parseIntegerInput,
} from "@/src/features/accounts/utils/account-schema";

import type {
	AdjustBalancePayload,
	AdjustmentFormValues,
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

function optionalIsoDate(value: string): string | undefined {
	const trimmed = value.trim();

	if (!trimmed) {
		return undefined;
	}

	if (parseDateOnly(trimmed)) {
		return new Date(`${trimmed}T00:00:00.000Z`).toISOString();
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
): CreateTransactionPayload {
	const payload: CreateTransactionPayload = {
		type: values.type,
		accountId: values.accountId.trim(),
		amount: requiredInteger(values.amount),
		occurredAt: optionalIsoDate(values.occurredAt) ?? "",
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
): UpdateDraftPayload {
	const payload: UpdateDraftPayload = {
		accountId: values.accountId.trim(),
		amount: requiredInteger(values.amount),
		occurredAt: optionalIsoDate(values.occurredAt) ?? "",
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

	const notes = optionalText(values.notes);
	if (notes) {
		payload.notes = notes;
	}

	if (values.tags && values.tags.length > 0) {
		payload.tags = values.tags;
	}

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
): AdjustBalancePayload {
	const payload: AdjustBalancePayload = {
		targetBalance: requiredInteger(values.targetBalance),
		reason: values.reason.trim(),
	};

	const occurredAt = optionalIsoDate(values.occurredAt);
	if (occurredAt) {
		payload.occurredAt = occurredAt;
	}

	const idempotencyKey = optionalText(values.idempotencyKey ?? "");
	if (idempotencyKey) {
		payload.idempotencyKey = idempotencyKey;
	}

	return payload;
}
