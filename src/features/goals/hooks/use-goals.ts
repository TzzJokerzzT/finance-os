"use client";

import { useQuery } from "@tanstack/react-query";

import { listGoals } from "../services/goal-service";
import { toGoalApiError } from "../utils/goal-api-errors";
import type {
	GoalApiError,
	SavingsGoalListData,
	SavingsGoalListParams,
} from "../utils/types";

/** Prefijo de caché de metas; toda mutación lo invalida completo. */
export const GOALS_QUERY_KEY = ["goals"] as const;

/** Clave del listado de metas según sus filtros. */
export function goalsListQueryKey(params?: SavingsGoalListParams) {
	return [...GOALS_QUERY_KEY, "list", params ?? {}] as const;
}

/** Clave del detalle de una meta. */
export function goalDetailQueryKey(id: string) {
	return [...GOALS_QUERY_KEY, "detail", id] as const;
}

/** Clave del historial de aportes y retiros de una meta. */
export function goalContributionsQueryKey(id: string) {
	return [...GOALS_QUERY_KEY, "contributions", id] as const;
}

/**
 * Listado de metas (`GET /api/v1/savings-goals`) sobre TanStack Query.
 *
 * El error queda normalizado en español para que la vista no conozca axios.
 * Sin reintentos: un 401/403 no se arregla repitiendo la petición.
 */
export function useGoals(params?: SavingsGoalListParams) {
	return useQuery<SavingsGoalListData, GoalApiError>({
		queryKey: goalsListQueryKey(params),
		queryFn: async () => {
			try {
				return await listGoals(params);
			} catch (error) {
				throw toGoalApiError(error);
			}
		},
		retry: false,
	});
}
