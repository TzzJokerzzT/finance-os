import { httpClient } from "@/src/services/http/client";

import type {
	AdjustBalancePayload,
	CreateCreditCardPaymentPayload,
	CreateCreditCardPurchasePayload,
	CreateTransactionPayload,
	ReverseTransactionData,
	ReverseTransactionPayload,
	Transaction,
	TransactionListData,
	TransactionListParams,
	UpdateDraftPayload,
} from "../utils/types";

/**
 * Servicios de movimientos (S11): solo arman la petición y desempaquetan
 * `data.data`.
 *
 * Los errores de axios se dejan pasar tal cual; traducirlos a campos y aviso
 * es responsabilidad de los hooks, que conocen al formulario.
 */

export const TRANSACTIONS_ENDPOINT = "/api/v1/transactions";

const ACCOUNTS_ENDPOINT = "/api/v1/accounts";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function transactionPath(id: string): string {
	return `${TRANSACTIONS_ENDPOINT}/${encodeURIComponent(id)}`;
}

/** `GET /api/v1/transactions` con filtros, orden y paginación por cursor. */
export async function listTransactions(
	params?: TransactionListParams,
): Promise<TransactionListData> {
	const { data } = await httpClient.get<ApiEnvelope<TransactionListData>>(
		TRANSACTIONS_ENDPOINT,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/transactions/{id}`. */
export async function getTransaction(id: string): Promise<Transaction> {
	const { data } = await httpClient.get<ApiEnvelope<Transaction>>(
		transactionPath(id),
	);

	return data.data;
}

/** `POST /api/v1/transactions`. */
export async function createTransaction(
	payload: CreateTransactionPayload,
): Promise<Transaction> {
	const { data } = await httpClient.post<ApiEnvelope<Transaction>>(
		TRANSACTIONS_ENDPOINT,
		payload,
	);

	return data.data;
}

/** `PATCH /api/v1/transactions/{id}` sobre borradores. */
export async function updateDraftTransaction(
	id: string,
	payload: UpdateDraftPayload,
): Promise<Transaction> {
	const { data } = await httpClient.patch<ApiEnvelope<Transaction>>(
		transactionPath(id),
		payload,
	);

	return data.data;
}

/** `DELETE /api/v1/transactions/{id}` descarta un borrador (204 sin cuerpo). */
export async function discardDraftTransaction(id: string): Promise<void> {
	await httpClient.delete(transactionPath(id));
}

/** `POST /api/v1/transactions/{id}/publish`. */
export async function publishTransaction(id: string): Promise<Transaction> {
	const { data } = await httpClient.post<ApiEnvelope<Transaction>>(
		`${transactionPath(id)}/publish`,
	);

	return data.data;
}

/** `POST /api/v1/transactions/{id}/reverse` con motivo. */
export async function reverseTransaction(
	id: string,
	payload: ReverseTransactionPayload,
): Promise<ReverseTransactionData> {
	const { data } = await httpClient.post<ApiEnvelope<ReverseTransactionData>>(
		`${transactionPath(id)}/reverse`,
		payload,
	);

	return data.data;
}

/** `POST /api/v1/accounts/{id}/credit-card/purchase` registra una compra con tarjeta. */
export async function purchaseWithCreditCard(
	accountId: string,
	payload: CreateCreditCardPurchasePayload,
): Promise<Transaction> {
	const { data } = await httpClient.post<ApiEnvelope<Transaction>>(
		`${ACCOUNTS_ENDPOINT}/${encodeURIComponent(accountId)}/credit-card/purchase`,
		payload,
	);

	return data.data;
}

/** `POST /api/v1/accounts/{id}/credit-card/payment` registra un pago de tarjeta. */
export async function payCreditCard(
	accountId: string,
	payload: CreateCreditCardPaymentPayload,
): Promise<Transaction> {
	const { data } = await httpClient.post<ApiEnvelope<Transaction>>(
		`${ACCOUNTS_ENDPOINT}/${encodeURIComponent(accountId)}/credit-card/payment`,
		payload,
	);

	return data.data;
}

/** `POST /api/v1/accounts/{id}/adjust` registra un ajuste de saldo. */
export async function adjustAccountBalance(
	accountId: string,
	payload: AdjustBalancePayload,
): Promise<Transaction> {
	const { data } = await httpClient.post<ApiEnvelope<Transaction>>(
		`${ACCOUNTS_ENDPOINT}/${encodeURIComponent(accountId)}/adjust`,
		payload,
	);

	return data.data;
}
