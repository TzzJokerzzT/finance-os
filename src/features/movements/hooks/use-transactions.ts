"use client";

import { useQuery } from "@tanstack/react-query";

import { listTransactions } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	TransactionApiError,
	TransactionListData,
	TransactionListParams,
} from "../utils/types";

/** Prefijo de caché de movimientos; toda mutación lo invalida completo. */
export const TRANSACTIONS_QUERY_KEY = ["transactions"] as const;

/** Clave del listado según sus filtros, orden y cursor. */
export function transactionsListQueryKey(params?: TransactionListParams) {
	return [...TRANSACTIONS_QUERY_KEY, "list", params ?? {}] as const;
}

/** Clave del detalle de un movimiento. */
export function transactionDetailQueryKey(id: string) {
	return [...TRANSACTIONS_QUERY_KEY, "detail", id] as const;
}

/**
 * Listado de movimientos (`GET /api/v1/transactions`) sobre TanStack Query.
 *
 * El error queda normalizado en español para que la vista no conozca axios.
 * Sin reintentos: un 401/403 no se arregla repitiendo la petición.
 */
export function useTransactions(params?: TransactionListParams) {
	return useQuery<TransactionListData, TransactionApiError>({
		queryKey: transactionsListQueryKey(params),
		queryFn: async () => {
			try {
				return await listTransactions(params);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		retry: false,
	});
}
