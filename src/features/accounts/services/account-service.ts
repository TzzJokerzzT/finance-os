import { httpClient } from "@/src/services/http/client";

import type {
	Account,
	AccountListData,
	AccountListParams,
	CreateAccountPayload,
	UpdateAccountPayload,
} from "../utils/types";

/**
 * Servicios de cuentas (S3): solo arman la petición y desempaquetan `data.data`.
 *
 * Los errores de axios se dejan pasar tal cual; traducirlos a campos y aviso
 * es responsabilidad de los hooks, que conocen al formulario.
 */

export const ACCOUNTS_ENDPOINT = "/api/v1/accounts";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

/** `GET /api/v1/accounts?type&includeInactive&limit&offset`. */
export async function listAccounts(
	params?: AccountListParams,
): Promise<AccountListData> {
	const { data } = await httpClient.get<ApiEnvelope<AccountListData>>(
		ACCOUNTS_ENDPOINT,
		{ params },
	);

	return data.data;
}

/** `POST /api/v1/accounts`. */
export async function createAccount(
	payload: CreateAccountPayload,
): Promise<Account> {
	const { data } = await httpClient.post<ApiEnvelope<Account>>(
		ACCOUNTS_ENDPOINT,
		payload,
	);

	return data.data;
}

/** `GET /api/v1/accounts/{id}`. */
export async function getAccount(id: string): Promise<Account> {
	const { data } = await httpClient.get<ApiEnvelope<Account>>(
		`${ACCOUNTS_ENDPOINT}/${encodeURIComponent(id)}`,
	);

	return data.data;
}

/** `PATCH /api/v1/accounts/{id}`. */
export async function updateAccount(
	id: string,
	payload: UpdateAccountPayload,
): Promise<Account> {
	const { data } = await httpClient.patch<ApiEnvelope<Account>>(
		`${ACCOUNTS_ENDPOINT}/${encodeURIComponent(id)}`,
		payload,
	);

	return data.data;
}
