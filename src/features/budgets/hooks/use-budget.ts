"use client";

import { useQuery } from "@tanstack/react-query";

import { getBudget } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type { BudgetApiError, BudgetView } from "../utils/types";
import { budgetDetailQueryKey } from "./use-budgets";

/**
 * Detalle de un presupuesto (`GET /api/v1/budgets/{id}`).
 *
 * Acepta un id nulo para montar el diálogo cerrado sin disparar la petición
 * hasta que haya un presupuesto seleccionado.
 */
export function useBudget(id: string | null | undefined) {
	return useQuery<BudgetView, BudgetApiError>({
		queryKey: budgetDetailQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toBudgetApiError(
					new Error("No se indicó el presupuesto a consultar."),
				);
			}

			try {
				return await getBudget(id);
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
