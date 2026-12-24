"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { closeBudgetPeriod } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	ClosedBudgetPeriodResponse,
} from "../utils/types";
import { BUDGETS_QUERY_KEY } from "./use-budgets";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

/**
 * Cierre de periodo de un presupuesto (`POST /api/v1/budgets/{id}/close-period`).
 *
 * El cierre calcula y crea el arrastre: invalida presupuestos y notificaciones.
 */
export function useCloseBudgetPeriod() {
	const queryClient = useQueryClient();

	return useMutation<ClosedBudgetPeriodResponse, BudgetApiError, string>({
		networkMode: "always",
		mutationFn: async (id) => {
			try {
				return await closeBudgetPeriod(id);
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
