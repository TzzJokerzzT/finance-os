"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateDebt } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type {
	DebtApiError,
	DebtView,
	UpdateDebtVariables,
} from "../utils/types";
import { DEBTS_QUERY_KEY, debtDetailQueryKey } from "./use-debts";

/**
 * Edición parcial de deuda (`PATCH /api/v1/debts/{id}`).
 *
 * Actualiza el detalle en caché e invalida el prefijo de deudas.
 */
export function useUpdateDebt() {
	const queryClient = useQueryClient();

	return useMutation<DebtView, DebtApiError, UpdateDebtVariables>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await updateDebt(id, payload);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
		onSuccess: (debt, { id }) => {
			queryClient.setQueryData(debtDetailQueryKey(id), debt);
			return queryClient.invalidateQueries({
				queryKey: DEBTS_QUERY_KEY,
			});
		},
	});
}
