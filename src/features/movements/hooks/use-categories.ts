"use client";

import { useQuery } from "@tanstack/react-query";

import { listCategories } from "../services/category-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	CategoryListData,
	CategoryListParams,
	TransactionApiError,
} from "../utils/types";

/** Prefijo de caché de categorías; crear/editar lo invalidan completo. */
export const CATEGORIES_QUERY_KEY = ["categories"] as const;

/** Clave del listado y árbol de categorías según sus filtros. */
export function categoriesListQueryKey(params?: CategoryListParams) {
	return [...CATEGORIES_QUERY_KEY, "list", params ?? {}] as const;
}

/**
 * Listado y árbol de categorías (`GET /api/v1/categories`) sobre TanStack Query.
 *
 * Sin reintentos: un 401/403 no se arregla repitiendo la petición.
 */
export function useCategories(params?: CategoryListParams) {
	return useQuery<CategoryListData, TransactionApiError>({
		queryKey: categoriesListQueryKey(params),
		queryFn: async () => {
			try {
				return await listCategories(params);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		retry: false,
	});
}
