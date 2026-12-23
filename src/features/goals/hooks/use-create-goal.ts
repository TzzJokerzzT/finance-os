"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createGoal } from "../services/goal-service";
import { toGoalApiError } from "../utils/goal-api-errors";
import type {
	CreateSavingsGoalPayload,
	GoalApiError,
	SavingsGoalView,
} from "../utils/types";
import { GOALS_QUERY_KEY } from "./use-goals";

/** Alta de meta (`POST /api/v1/savings-goals`). Invalida metas. */
export function useCreateGoal() {
	const queryClient = useQueryClient();

	return useMutation<SavingsGoalView, GoalApiError, CreateSavingsGoalPayload>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await createGoal(payload);
			} catch (error) {
				throw toGoalApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: GOALS_QUERY_KEY }),
	});
}
