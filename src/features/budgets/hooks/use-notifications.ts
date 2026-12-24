"use client";

import { useQuery } from "@tanstack/react-query";

import {
	getUnreadNotificationCount,
	listNotifications,
} from "../services/notification-service";
import { toBudgetApiError } from "../utils/budget-api-errors";
import type {
	BudgetApiError,
	NotificationListData,
	NotificationListParams,
	NotificationUnreadCount,
} from "../utils/types";

/** Prefijo de caché de notificaciones; toda mutación lo invalida completo. */
export const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

/** Clave del listado de notificaciones según sus filtros. */
export function notificationsListQueryKey(params?: NotificationListParams) {
	return [...NOTIFICATIONS_QUERY_KEY, "list", params ?? {}] as const;
}

/** Clave del resumen de no leídas. */
export function notificationsUnreadCountQueryKey() {
	return [...NOTIFICATIONS_QUERY_KEY, "unread-count"] as const;
}

/**
 * Listado de notificaciones (`GET /api/v1/notifications`) sobre TanStack Query.
 * Sin reintentos: un 401/403 no se arregla repitiendo la petición.
 */
export function useNotifications(params?: NotificationListParams) {
	return useQuery<NotificationListData, BudgetApiError>({
		queryKey: notificationsListQueryKey(params),
		queryFn: async () => {
			try {
				return await listNotifications(params);
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		retry: false,
	});
}

/** Conteo de notificaciones no leídas (`/notifications/unread-count`). */
export function useUnreadNotificationCount() {
	return useQuery<NotificationUnreadCount, BudgetApiError>({
		queryKey: notificationsUnreadCountQueryKey(),
		queryFn: async () => {
			try {
				return await getUnreadNotificationCount();
			} catch (error) {
				throw toBudgetApiError(error);
			}
		},
		retry: false,
	});
}
