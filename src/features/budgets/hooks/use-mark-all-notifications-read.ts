"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { markAllNotificationsRead } from "../services/notification-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	MarkAllNotificationsReadData,
	MarkAllNotificationsReadPayload,
} from "../utils/types";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

/** Marca todas las notificaciones como leídas (`PATCH /read-all`). */
export function useMarkAllNotificationsRead() {
	const queryClient = useQueryClient();

	return useMutation<
		MarkAllNotificationsReadData,
		BudgetApiError,
		MarkAllNotificationsReadPayload | undefined
	>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await markAllNotificationsRead(payload);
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
