"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateBudget } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	BudgetView,
	UpdateBudgetVariables,
} from "../utils/types";
import { BUDGETS_QUERY_KEY, budgetDetailQueryKey } from "./use-budgets";

/**
 * Edición parcial de presupuesto (`PATCH /api/v1/budgets/{id}`).
 *
 * Actualiza el detalle en caché e invalida el prefijo de presupuestos.
 */
export function useUpdateBudget() {
	const queryClient = useQueryClient();

	return useMutation<BudgetView, BudgetApiError, UpdateBudgetVariables>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await updateBudget(id, payload);
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		onSuccess: (budget, { id }) => {
			queryClient.setQueryData(budgetDetailQueryKey(id), budget);
			return queryClient.invalidateQueries({
				queryKey: BUDGETS_QUERY_KEY,
			});
		},
	});
}
