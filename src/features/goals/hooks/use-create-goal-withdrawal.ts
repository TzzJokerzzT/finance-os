"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";
import { TRANSACTIONS_QUERY_KEY } from "@/src/features/movements/hooks/use-transactions";

import { createGoalWithdrawal } from "../services/goal-service";
import { toGoalApiError } from "../utils/goal-api-errors";
import {
	clearGoalIdempotencyKey,
	resolveGoalIdempotencyKey,
} from "../utils/goal-payload";
import type {
	CreateGoalWithdrawalVariables,
	GoalApiError,
	GoalContributionView,
} from "../utils/types";
import { GOALS_QUERY_KEY } from "./use-goals";

/**
 * Retiro de una meta (`POST /api/v1/savings-goals/{id}/withdrawals`).
 *
 * Invalida metas, cuentas y movimientos: el retiro reduce el acumulado y crea
 * una transacción inversa que cambia saldos y listados.
 */
export function useCreateGoalWithdrawal() {
	const queryClient = useQueryClient();

	return useMutation<
		GoalContributionView,
		GoalApiError,
		CreateGoalWithdrawalVariables
	>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			const idempotencyKey = resolveGoalIdempotencyKey(
				`withdrawal:${id}`,
				payload.idempotencyKey,
			);

			try {
				return await createGoalWithdrawal(id, {
					...payload,
					idempotencyKey,
				});
			} catch (error) {
				throw toGoalApiError(error);
			}
		},
		onSuccess: (_data, variables) => {
			clearGoalIdempotencyKey(`withdrawal:${variables.id}`);

			return Promise.all([
				queryClient.invalidateQueries({ queryKey: GOALS_QUERY_KEY }),
				queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
				queryClient.invalidateQueries({ queryKey: TRANSACTIONS_QUERY_KEY }),
			]);
		},
	});
}
