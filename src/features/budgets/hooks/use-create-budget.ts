"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createBudget } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	BudgetView,
	CreateBudgetPayload,
} from "../utils/types";
import { BUDGETS_QUERY_KEY } from "./use-budgets";

/** Alta de presupuesto (`POST /api/v1/budgets`). Invalida presupuestos. */
export function useCreateBudget() {
	const queryClient = useQueryClient();

	return useMutation<BudgetView, BudgetApiError, CreateBudgetPayload>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await createBudget(payload);
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: BUDGETS_QUERY_KEY }),
	});
}
