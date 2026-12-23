"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateCategory } from "../services/category-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	Category,
	TransactionApiError,
	UpdateCategoryVariables,
} from "../utils/types";
import { CATEGORIES_QUERY_KEY } from "./use-categories";

/**
 * Edición parcial de categoría (`PATCH /api/v1/categories/{id}`).
 *
 * Invalida la caché de categorías para refrescar nombre, padre y estado.
 */
export function useUpdateCategory() {
	const queryClient = useQueryClient();

	return useMutation<Category, TransactionApiError, UpdateCategoryVariables>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await updateCategory(id, payload);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY }),
	});
}
