"use client";

import { useQuery } from "@tanstack/react-query";

import { listAccounts } from "../services/account-service";
import { toAccountApiError } from "../utils/account-api-errors";
import type {
	AccountApiError,
	AccountListData,
	AccountListParams,
} from "../utils/types";

/** Prefijo de caché de cuentas; crear/editar lo invalidan completo. */
export const ACCOUNTS_QUERY_KEY = ["accounts"] as const;

/** Clave del listado según sus filtros y paginación. */
export function accountsListQueryKey(params?: AccountListParams) {
	return [...ACCOUNTS_QUERY_KEY, "list", params ?? {}] as const;
}

/** Clave del detalle de una cuenta. */
export function accountDetailQueryKey(id: string) {
	return [...ACCOUNTS_QUERY_KEY, "detail", id] as const;
}

/**
 * Listado de cuentas (`GET /api/v1/accounts`) sobre TanStack Query.
 *
 * El error queda normalizado igual que en las mutaciones para que la vista
 * muestre el mensaje en español sin conocer axios. Sin reintentos: un 401/403
 * no se arregla repitiendo la petición.
 */
export function useAccounts(params?: AccountListParams) {
	return useQuery<AccountListData, AccountApiError>({
		queryKey: accountsListQueryKey(params),
		queryFn: async () => {
			try {
				return await listAccounts(params);
			} catch (error) {
				throw toAccountApiError(error);
			}
		},
		retry: false,
	});
}
