"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createCategory } from "../services/category-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	Category,
	CreateCategoryPayload,
	TransactionApiError,
} from "../utils/types";
import { CATEGORIES_QUERY_KEY } from "./use-categories";

/**
 * Alta de categoría (`POST /api/v1/categories`).
 *
 * Invalida la caché de categorías para refrescar listado y árbol.
 */
export function useCreateCategory() {
	const queryClient = useQueryClient();

	return useMutation<Category, TransactionApiError, CreateCategoryPayload>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await createCategory(payload);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY }),
	});
}
