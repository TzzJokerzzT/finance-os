"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";

import { reverseTransaction } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	ReverseTransactionData,
	ReverseTransactionVariables,
	TransactionApiError,
} from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

/**
 * Reversión con motivo (`POST /api/v1/transactions/{id}/reverse`).
 *
 * Genera asientos inversos: invalida movimientos y cuentas.
 */
export function useReverseTransaction() {
	const queryClient = useQueryClient();

	return useMutation<
		ReverseTransactionData,
		TransactionApiError,
		ReverseTransactionVariables
	>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await reverseTransaction(id, payload);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({
					queryKey: TRANSACTIONS_QUERY_KEY,
				}),
				queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
			]),
	});
}
