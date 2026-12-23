"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { markNotificationRead } from "../services/notification-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type { BudgetApiError, NotificationView } from "../utils/types";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

/** Marca una notificación como leída (`PATCH /notifications/{id}/read`). */
export function useMarkNotificationRead() {
	const queryClient = useQueryClient();

	return useMutation<NotificationView, BudgetApiError, string>({
		networkMode: "always",
		mutationFn: async (id) => {
			try {
				return await markNotificationRead(id);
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
