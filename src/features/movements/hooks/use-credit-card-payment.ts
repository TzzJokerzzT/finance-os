"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";

import { payCreditCard } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	CreditCardPaymentVariables,
	Transaction,
	TransactionApiError,
} from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

/**
 * Pago de tarjeta de crédito
 * (`POST /api/v1/accounts/{id}/credit-card/payment`): transfiere desde una
 * cuenta de origen a la tarjeta y reduce su deuda.
 */
export function useCreditCardPayment() {
	const queryClient = useQueryClient();

	return useMutation<
		Transaction,
		TransactionApiError,
		CreditCardPaymentVariables
	>({
		networkMode: "always",
		mutationFn: async ({ accountId, payload }) => {
			try {
				return await payCreditCard(accountId, payload);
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
