"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";
import { TRANSACTIONS_QUERY_KEY } from "@/src/features/movements/hooks/use-transactions";

import { registerDebtPayment } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type {
	DebtApiError,
	DebtPaymentView,
	RegisterDebtPaymentVariables,
} from "../utils/types";
import { DEBTS_QUERY_KEY } from "./use-debts";

/**
 * Registro de pago de deuda (`POST /api/v1/debts/{id}/payments`).
 *
 * Invalida deudas, cuentas y movimientos: el pago reduce el pasivo y genera
 * una transacción que cambia saldos y listados.
 */
export function useRegisterDebtPayment() {
	const queryClient = useQueryClient();

	return useMutation<
		DebtPaymentView,
		DebtApiError,
		RegisterDebtPaymentVariables
	>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await registerDebtPayment(id, payload);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: DEBTS_QUERY_KEY }),
				queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
				queryClient.invalidateQueries({ queryKey: TRANSACTIONS_QUERY_KEY }),
			]),
	});
}
