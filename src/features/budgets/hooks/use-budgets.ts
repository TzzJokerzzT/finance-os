"use client";

import { useQuery } from "@tanstack/react-query";

import { listBudgets } from "../services/budget-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	BudgetListData,
	BudgetListParams,
	BudgetProgressParams,
} from "../utils/types";

/** Prefijo de caché de presupuestos; toda mutación lo invalida completo. */
export const BUDGETS_QUERY_KEY = ["budgets"] as const;

/** Clave del listado de presupuestos según sus filtros. */
export function budgetsListQueryKey(params?: BudgetListParams) {
	return [...BUDGETS_QUERY_KEY, "list", params ?? {}] as const;
}

/** Clave del listado de progreso según sus filtros. */
export function budgetsProgressQueryKey(params?: BudgetProgressParams) {
	return [...BUDGETS_QUERY_KEY, "progress", "list", params ?? {}] as const;
}

/** Clave del detalle de un presupuesto. */
export function budgetDetailQueryKey(id: string) {
	return [...BUDGETS_QUERY_KEY, "detail", id] as const;
}

/** Clave del progreso individual de un presupuesto. */
export function budgetProgressDetailQueryKey(id: string) {
	return [...BUDGETS_QUERY_KEY, "progress", "detail", id] as const;
}

/**
 * Listado de presupuestos (`GET /api/v1/budgets`) sobre TanStack Query.
 *
 * El error queda normalizado en español para que la vista no conozca axios.
 * Sin reintentos: un 401/403 no se arregla repitiendo la petición.
 */
export function useBudgets(params?: BudgetListParams) {
	return useQuery<BudgetListData, BudgetApiError>({
		queryKey: budgetsListQueryKey(params),
		queryFn: async () => {
			try {
				return await listBudgets(params);
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		retry: false,
	});
}
