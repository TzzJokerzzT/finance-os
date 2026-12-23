"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { getBudgetsProgress } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	BudgetProgressListData,
	BudgetProgressParams,
} from "../utils/types";
import { budgetsProgressQueryKey } from "./use-budgets";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

/**
 * Listado de progreso (`GET /api/v1/budgets/progress`) sobre TanStack Query.
 *
 * El endpoint hace upsert de alertas por umbral, así que al recibir datos se
 * invalida el prefijo de notificaciones para refrescar el centro de alertas.
 */
export function useBudgetsProgress(params?: BudgetProgressParams) {
	const queryClient = useQueryClient();
	const query = useQuery<BudgetProgressListData, BudgetApiError>({
		queryKey: budgetsProgressQueryKey(params),
		queryFn: async () => {
			try {
				return await getBudgetsProgress(params);
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		retry: false,
	});

	const dataUpdatedAt = query.dataUpdatedAt;

	useEffect(() => {
		if (dataUpdatedAt > 0) {
			void queryClient.invalidateQueries({
				queryKey: NOTIFICATIONS_QUERY_KEY,
			});
		}
	}, [dataUpdatedAt, queryClient]);

	return query;
}
