"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateGoal } from "../services/goal-service";
import { toGoalApiError } from "../utils/goal-api-errors";
import type {
	GoalApiError,
	SavingsGoalView,
	UpdateSavingsGoalVariables,
} from "../utils/types";
import { GOALS_QUERY_KEY, goalDetailQueryKey } from "./use-goals";

/**
 * Edición parcial de meta (`PATCH /api/v1/savings-goals/{id}`).
 *
 * Actualiza el detalle en caché e invalida el prefijo de metas.
 */
export function useUpdateGoal() {
	const queryClient = useQueryClient();

	return useMutation<SavingsGoalView, GoalApiError, UpdateSavingsGoalVariables>(
		{
			networkMode: "always",
			mutationFn: async ({ id, payload }) => {
				try {
					return await updateGoal(id, payload);
				} catch (error) {
					throw toGoalApiError(error);
				}
			},
			onSuccess: (goal, { id }) => {
				queryClient.setQueryData(goalDetailQueryKey(id), goal);
				return queryClient.invalidateQueries({
					queryKey: GOALS_QUERY_KEY,
				});
			},
		},
	);
}
