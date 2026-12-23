"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateDraftTransaction } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	Transaction,
	TransactionApiError,
	UpdateDraftTransactionVariables,
} from "../utils/types";
import {
	TRANSACTIONS_QUERY_KEY,
	transactionDetailQueryKey,
} from "./use-transactions";

/**
 * Edición parcial de un borrador (`PATCH /api/v1/transactions/{id}`).
 *
 * Un borrador no mueve saldos: actualiza su detalle en caché e invalida solo
 * el prefijo de movimientos.
 */
export function useUpdateDraftTransaction() {
	const queryClient = useQueryClient();

	return useMutation<
		Transaction,
		TransactionApiError,
		UpdateDraftTransactionVariables
	>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await updateDraftTransaction(id, payload);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: (transaction, { id }) => {
			queryClient.setQueryData(transactionDetailQueryKey(id), transaction);
			return queryClient.invalidateQueries({
				queryKey: TRANSACTIONS_QUERY_KEY,
			});
		},
	});
}
