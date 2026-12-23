"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";
import { TRANSACTIONS_QUERY_KEY } from "@/src/features/movements/hooks/use-transactions";

import { createGoalContribution } from "../services/goal-service";
import { toGoalApiError } from "../utils/goal-api-errors";
import {
	clearGoalIdempotencyKey,
	resolveGoalIdempotencyKey,
} from "../utils/goal-payload";
import type {
	CreateGoalContributionVariables,
	GoalApiError,
	GoalContributionView,
} from "../utils/types";
import { GOALS_QUERY_KEY } from "./use-goals";

/**
 * Registro de aporte a una meta
 * (`POST /api/v1/savings-goals/{id}/contributions`).
 *
 * Invalida metas, cuentas y movimientos: el aporte actualiza el acumulado y
 * genera o vincula una transacción que cambia saldos y listados.
 */
export function useCreateGoalContribution() {
	const queryClient = useQueryClient();

	return useMutation<
		GoalContributionView,
		GoalApiError,
		CreateGoalContributionVariables
	>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			const idempotencyKey = resolveGoalIdempotencyKey(
				`contribution:${id}`,
				payload.idempotencyKey,
			);

			try {
				return await createGoalContribution(id, {
					...payload,
					idempotencyKey,
				});
			} catch (error) {
				throw toGoalApiError(error);
			}
		},
		onSuccess: (_data, variables) => {
			clearGoalIdempotencyKey(`contribution:${variables.id}`);

			return Promise.all([
				queryClient.invalidateQueries({ queryKey: GOALS_QUERY_KEY }),
				queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
				queryClient.invalidateQueries({ queryKey: TRANSACTIONS_QUERY_KEY }),
			]);
		},
	});
}
