"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
	getUnreadNotificationCount,
	listNotifications,
	markAllNotificationsRead,
	markNotificationRead,
} from "../services/notification-service";
import { toNotificationApiError } from "../utils/notifications-api-errors";
import type {
	MarkAllNotificationsReadData,
	MarkAllNotificationsReadPayload,
	NotificationApiError,
	NotificationListData,
	NotificationListParams,
	NotificationUnreadCount,
	NotificationView,
} from "../utils/types";
import { ANALYTICS_QUERY_KEY } from "./use-analytics";

/** Prefijo de caché de notificaciones; toda mutación lo invalida completo. */
export const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

export function notificationsListQueryKey(params?: NotificationListParams) {
	return [...NOTIFICATIONS_QUERY_KEY, "list", params ?? {}] as const;
}

export function notificationsUnreadCountQueryKey() {
	return [...NOTIFICATIONS_QUERY_KEY, "unread-count"] as const;
}

/** Listado de notificaciones (`GET /api/v1/notifications`). */
export function useNotifications(params?: NotificationListParams) {
	return useQuery<NotificationListData, NotificationApiError>({
		queryKey: notificationsListQueryKey(params),
		queryFn: async () => {
			try {
				return await listNotifications(params);
			} catch (error) {
				throw toNotificationApiError(error);
			}
		},
		retry: false,
	});
}

/** Conteo de no leídas (`/notifications/unread-count`). */
export function useUnreadNotificationCount() {
	return useQuery<NotificationUnreadCount, NotificationApiError>({
		queryKey: notificationsUnreadCountQueryKey(),
		queryFn: async () => {
			try {
				return await getUnreadNotificationCount();
			} catch (error) {
				throw toNotificationApiError(error);
			}
		},
		retry: false,
	});
}

function invalidateNotificationCaches(
	queryClient: ReturnType<typeof useQueryClient>,
) {
	void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
	void queryClient.invalidateQueries({ queryKey: ANALYTICS_QUERY_KEY });
}

/** Marca una notificación como leída (`PATCH /notifications/{id}/read`). */
export function useMarkNotificationRead() {
	const queryClient = useQueryClient();

	return useMutation<NotificationView, NotificationApiError, string>({
		networkMode: "always",
		mutationFn: async (id) => {
			try {
				return await markNotificationRead(id);
			} catch (error) {
				throw toNotificationApiError(error);
			}
		},
		onSuccess: () => invalidateNotificationCaches(queryClient),
	});
}

/** Marca todas las notificaciones como leídas (`PATCH /notifications/read-all`). */
export function useMarkAllNotificationsRead() {
	const queryClient = useQueryClient();

	return useMutation<
		MarkAllNotificationsReadData,
		NotificationApiError,
		MarkAllNotificationsReadPayload | undefined
	>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await markAllNotificationsRead(payload);
			} catch (error) {
				throw toNotificationApiError(error);
			}
		},
		onSuccess: () => invalidateNotificationCaches(queryClient),
	});
}
