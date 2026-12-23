"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { evaluateNotifications } from "../services/notification-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type { BudgetApiError, NotificationEvaluateData } from "../utils/types";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

/** Evaluación de alertas (`POST /api/v1/notifications/evaluate`). */
export function useEvaluateNotifications() {
	const queryClient = useQueryClient();

	return useMutation<NotificationEvaluateData, BudgetApiError, void>({
		networkMode: "always",
		mutationFn: async () => {
			try {
				return await evaluateNotifications();
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: NOTIFICATIONS_QUERY_KEY,
			}),
	});
}
