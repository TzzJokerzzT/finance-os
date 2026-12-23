"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";

import { publishTransaction } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type { Transaction, TransactionApiError } from "../utils/types";
import {
	TRANSACTIONS_QUERY_KEY,
	transactionDetailQueryKey,
} from "./use-transactions";

/**
 * Publicación de un borrador (`POST /api/v1/transactions/{id}/publish`).
 *
 * Publicar asienta el movimiento: actualiza el detalle e invalida movimientos
 * y cuentas.
 */
export function usePublishTransaction() {
	const queryClient = useQueryClient();

	return useMutation<Transaction, TransactionApiError, string>({
		networkMode: "always",
		mutationFn: async (id) => {
			try {
				return await publishTransaction(id);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: (transaction, id) => {
			queryClient.setQueryData(transactionDetailQueryKey(id), transaction);
			return Promise.all([
				queryClient.invalidateQueries({
					queryKey: TRANSACTIONS_QUERY_KEY,
				}),
				queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
			]);
		},
	});
}
