"use client";

import { useQuery } from "@tanstack/react-query";

import { getBudgetProgress } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type { BudgetApiError, BudgetProgressView } from "../utils/types";
import { budgetProgressDetailQueryKey } from "./use-budgets";

/** Progreso individual (`GET /api/v1/budgets/{id}/progress`). */
export function useBudgetProgress(id: string | null | undefined) {
	return useQuery<BudgetProgressView, BudgetApiError>({
		queryKey: budgetProgressDetailQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toBudgetApiError(
					new Error("No se indicó el presupuesto a consultar."),
				);
			}

			try {
				return await getBudgetProgress(id);
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
