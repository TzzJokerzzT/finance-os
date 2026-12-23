"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { closeExpiredBudgetPeriods } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	CloseExpiredBudgetPeriodsData,
} from "../utils/types";
import { BUDGETS_QUERY_KEY } from "./use-budgets";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

/**
 * Cierre masivo de periodos vencidos
 * (`POST /api/v1/budgets/close-expired-periods`).
 *
 * Invalida presupuestos y notificaciones porque crea arrastres y alertas.
 */
export function useCloseExpiredBudgetPeriods() {
	const queryClient = useQueryClient();

	return useMutation<CloseExpiredBudgetPeriodsData, BudgetApiError, void>({
		networkMode: "always",
		mutationFn: async () => {
			try {
				return await closeExpiredBudgetPeriods();
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: BUDGETS_QUERY_KEY }),
				queryClient.invalidateQueries({
					queryKey: NOTIFICATIONS_QUERY_KEY,
				}),
			]),
	});
}
