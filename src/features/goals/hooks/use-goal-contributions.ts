"use client";

import { useQuery } from "@tanstack/react-query";

import { listGoalContributions } from "../services/goal-service";
import { toGoalApiError } from "../utils/goal-api-errors";
import type { GoalApiError, GoalContributionListData } from "../utils/types";
import { goalContributionsQueryKey } from "./use-goals";

/** Historial de aportes y retiros (`GET /api/v1/savings-goals/{id}/contributions`). */
export function useGoalContributions(id: string | null | undefined) {
	return useQuery<GoalContributionListData, GoalApiError>({
		queryKey: goalContributionsQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toGoalApiError(new Error("No se indicó la meta a consultar."));
			}

			try {
				return await listGoalContributions(id);
			} catch (error) {
				throw toGoalApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
