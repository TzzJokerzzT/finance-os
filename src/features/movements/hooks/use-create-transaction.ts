"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";

import { createTransaction } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	CreateTransactionPayload,
	Transaction,
	TransactionApiError,
} from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

/**
 * Alta de movimiento (`POST /api/v1/transactions`).
 *
 * Invalida movimientos y cuentas porque el asiento cambia saldos y listados.
 */
export function useCreateTransaction() {
	const queryClient = useQueryClient();

	return useMutation<
		Transaction,
		TransactionApiError,
		CreateTransactionPayload
	>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await createTransaction(payload);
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
