import { httpClient } from "@/src/services/http/client";

import type {
	MarkAllNotificationsReadData,
	MarkAllNotificationsReadPayload,
	NotificationEvaluateData,
	NotificationListData,
	NotificationListParams,
	NotificationUnreadCount,
	NotificationView,
} from "../utils/types";

/**
 * Servicios de notificaciones (S10, S11): solo arman la petición y
 * desempaquetan `data.data`. Los errores de axios se traducen en los hooks.
 */

export const NOTIFICATIONS_ENDPOINT = "/api/v1/notifications";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function notificationPath(id: string): string {
	return `${NOTIFICATIONS_ENDPOINT}/${encodeURIComponent(id)}`;
}

/** `GET /api/v1/notifications` con filtros y paginación. */
export async function listNotifications(
	params?: NotificationListParams,
): Promise<NotificationListData> {
	const { data } = await httpClient.get<ApiEnvelope<NotificationListData>>(
		NOTIFICATIONS_ENDPOINT,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/notifications/unread-count`. */
export async function getUnreadNotificationCount(): Promise<NotificationUnreadCount> {
	const { data } = await httpClient.get<ApiEnvelope<NotificationUnreadCount>>(
		`${NOTIFICATIONS_ENDPOINT}/unread-count`,
	);

	return data.data;
}

/** `POST /api/v1/notifications/evaluate`. */
export async function evaluateNotifications(): Promise<NotificationEvaluateData> {
	const { data } = await httpClient.post<ApiEnvelope<NotificationEvaluateData>>(
		`${NOTIFICATIONS_ENDPOINT}/evaluate`,
	);

	return data.data;
}

/** `PATCH /api/v1/notifications/read-all` con filtro opcional. */
export async function markAllNotificationsRead(
	payload?: MarkAllNotificationsReadPayload,
): Promise<MarkAllNotificationsReadData> {
	const { data } = await httpClient.patch<
		ApiEnvelope<MarkAllNotificationsReadData>
	>(
		`${NOTIFICATIONS_ENDPOINT}/read-all`,
		payload && Object.keys(payload).length > 0 ? payload : undefined,
	);

	return data.data;
}

/** `PATCH /api/v1/notifications/{id}/read`. */
export async function markNotificationRead(
	id: string,
): Promise<NotificationView> {
	const { data } = await httpClient.patch<ApiEnvelope<NotificationView>>(
		`${notificationPath(id)}/read`,
	);

	return data.data;
}
