"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createDebt } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type { CreateDebtPayload, DebtApiError, DebtView } from "../utils/types";
import { DEBTS_QUERY_KEY } from "./use-debts";

/** Alta de deuda (`POST /api/v1/debts`). Invalida deudas. */
export function useCreateDebt() {
	const queryClient = useQueryClient();

	return useMutation<DebtView, DebtApiError, CreateDebtPayload>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await createDebt(payload);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: DEBTS_QUERY_KEY }),
	});
}
