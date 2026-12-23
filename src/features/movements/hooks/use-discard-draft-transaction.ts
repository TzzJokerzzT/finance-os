"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { discardDraftTransaction } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type { TransactionApiError } from "../utils/types";
import {
	TRANSACTIONS_QUERY_KEY,
	transactionDetailQueryKey,
} from "./use-transactions";

/**
 * Descarte de borrador (`DELETE /api/v1/transactions/{id}`).
 *
 * Limpia el detalle en caché e invalida el listado de movimientos.
 */
export function useDiscardDraftTransaction() {
	const queryClient = useQueryClient();

	return useMutation<void, TransactionApiError, string>({
		networkMode: "always",
		mutationFn: async (id) => {
			try {
				await discardDraftTransaction(id);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: (_, id) => {
			queryClient.removeQueries({
				queryKey: transactionDetailQueryKey(id),
			});
			return queryClient.invalidateQueries({
				queryKey: TRANSACTIONS_QUERY_KEY,
			});
		},
	});
}
