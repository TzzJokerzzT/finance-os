"use client";

import { useMutation } from "@tanstack/react-query";

import { simulateExtraPayments } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type {
	DebtApiError,
	ExtraPaymentSimulationView,
	SimulateExtraPaymentsVariables,
} from "../utils/types";

/**
 * Simulación de abonos extra (`POST /api/v1/debts/{id}/simulate`).
 *
 * Es de solo lectura: no crea transacciones ni modifica la deuda, así que no
 * invalida ninguna caché.
 */
export function useSimulateExtraPayments() {
	return useMutation<
		ExtraPaymentSimulationView,
		DebtApiError,
		SimulateExtraPaymentsVariables
	>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await simulateExtraPayments(id, payload);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
	});
}
