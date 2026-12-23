"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";

import { adjustAccountBalance } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	AdjustBalanceVariables,
	Transaction,
	TransactionApiError,
} from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

/**
 * Ajuste de saldo con justificación (`POST /api/v1/accounts/{id}/adjust`).
 *
 * Corrige el saldo de la cuenta: invalida movimientos y cuentas.
 */
export function useAdjustBalance() {
	const queryClient = useQueryClient();

	return useMutation<Transaction, TransactionApiError, AdjustBalanceVariables>({
		networkMode: "always",
		mutationFn: async ({ accountId, payload }) => {
			try {
				return await adjustAccountBalance(accountId, payload);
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
