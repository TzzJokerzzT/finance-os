"use client";

import { useQuery } from "@tanstack/react-query";

import { getGoal } from "../services/goal-service";
import { toGoalApiError } from "../utils/goal-api-errors";
import type { GoalApiError, SavingsGoalView } from "../utils/types";
import { goalDetailQueryKey } from "./use-goals";

/**
 * Detalle de una meta (`GET /api/v1/savings-goals/{id}`).
 *
 * Acepta un id nulo para montar el detalle cerrado sin disparar la petición
 * hasta que haya una meta seleccionada.
 */
export function useGoal(id: string | null | undefined) {
	return useQuery<SavingsGoalView, GoalApiError>({
		queryKey: goalDetailQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toGoalApiError(new Error("No se indicó la meta a consultar."));
			}

			try {
				return await getGoal(id);
			} catch (error) {
				throw toGoalApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
