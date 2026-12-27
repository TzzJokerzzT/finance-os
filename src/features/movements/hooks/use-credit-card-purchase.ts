"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";

import { purchaseWithCreditCard } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	CreditCardPurchaseVariables,
	Transaction,
	TransactionApiError,
} from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

/**
 * Compra con tarjeta de crédito
 * (`POST /api/v1/accounts/{id}/credit-card/purchase`): aumenta la deuda de la
 * tarjeta e invalida movimientos y cuentas.
 */
export function useCreditCardPurchase() {
	const queryClient = useQueryClient();

	return useMutation<
		Transaction,
		TransactionApiError,
		CreditCardPurchaseVariables
	>({
		networkMode: "always",
		mutationFn: async ({ accountId, payload }) => {
			try {
				return await purchaseWithCreditCard(accountId, payload);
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
