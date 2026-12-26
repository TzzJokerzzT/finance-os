"use client";

import { Badge, type BadgeTone, Button, Panel } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import {
	useMarkAllNotificationsRead,
	useMarkNotificationRead,
	useNotifications,
	useUnreadNotificationCount,
} from "../hooks/use-notifications";
import {
	NOTIFICATION_SEVERITY_LABELS,
	NOTIFICATION_TYPE_LABELS,
} from "../utils/constants";
import { formatShortDate } from "../utils/format";
import type { NotificationSeverity, NotificationView } from "../utils/types";

const LIST_ERROR_FALLBACK_MESSAGE =
	"No pudimos cargar las alertas financieras.";
const MARK_READ_ERROR_FALLBACK_MESSAGE =
	"No pudimos marcar la alerta como leída.";
const MARK_ALL_ERROR_FALLBACK_MESSAGE =
	"No pudimos marcar las alertas como leídas.";

function severityTone(severity: NotificationSeverity): BadgeTone {
	switch (severity) {
		case "CRITICAL":
			return "danger";
		case "WARNING":
			return "warning";
		default:
			return "info";
	}
}

function referenceCopy(notification: NotificationView): string | undefined {
	if (!notification.referenceType && !notification.referenceId) {
		return undefined;
	}

	return [notification.referenceType, notification.referenceId]
		.filter(Boolean)
		.join(" · ");
}

/** Centro de alertas financieras (S5): listado, lectura y invalidación. */
export function NotificationsCenter({ limit = 10 }: { limit?: number }) {
	const listQuery = useNotifications({ limit });
	const unreadQuery = useUnreadNotificationCount();
	const markRead = useMarkNotificationRead();
	const markAllRead = useMarkAllNotificationsRead();
	const items = listQuery.data?.items ?? [];
	const unreadCount =
		unreadQuery.data?.unreadCount ?? listQuery.data?.unreadCount ?? 0;

	const handleMarkRead = (id: string) => {
		if (markRead.isPending) {
			return;
		}

		markRead.mutate(id, {
			onSuccess: () => showToast("Notificación marcada como leída", "success"),
			onError: (markError) =>
				showToast(
					markError.message ?? MARK_READ_ERROR_FALLBACK_MESSAGE,
					"error",
				),
		});
	};

	const handleMarkAllRead = () => {
		if (markAllRead.isPending || unreadCount === 0) {
			return;
		}

		markAllRead.mutate(undefined, {
			onSuccess: () => showToast("Alertas marcadas como leídas", "success"),
			onError: (markAllError) =>
				showToast(
					markAllError.message ?? MARK_ALL_ERROR_FALLBACK_MESSAGE,
					"error",
				),
		});
	};

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div className="flex flex-wrap items-start justify-between gap-s-3">
				<div>
					<h2 className="text-card text-text-1">Alertas financieras</h2>
					<p className="mt-1.5 text-body text-text-2">
						{`${unreadCount} sin leer`}
					</p>
				</div>
				<Button
					type="button"
					tone="secondary"
					onClick={handleMarkAllRead}
					isLoading={markAllRead.isPending}
					isDisabled={
						listQuery.isPending ||
						listQuery.isError ||
						unreadCount === 0 ||
						markAllRead.isPending
					}
				>
					Marcar todas como leídas
				</Button>
			</div>

			{listQuery.isPending ? (
				<output className="block text-body text-text-2">
					Cargando alertas…
				</output>
			) : listQuery.isError ? (
				<div className="flex flex-col items-center gap-s-3 text-center">
					<p className="text-body text-text-2">
						{listQuery.error?.message ?? LIST_ERROR_FALLBACK_MESSAGE}
					</p>
					<Button
						type="button"
						tone="secondary"
						onClick={() => void listQuery.refetch()}
					>
						Reintentar
					</Button>
				</div>
			) : items.length === 0 ? (
				<p className="text-center text-body text-text-2">
					No tienes alertas financieras por ahora.
				</p>
			) : (
				<ul className="flex flex-col gap-s-3">
					{items.map((notification) => {
						const isUnread = notification.readAt === null;
						const reference = referenceCopy(notification);

						return (
							<li key={notification.id}>
								<Panel
									as="article"
									className="flex flex-col gap-s-3 sm:flex-row sm:items-start sm:justify-between"
								>
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-s-2">
											<Badge tone={severityTone(notification.severity)}>
												{NOTIFICATION_SEVERITY_LABELS[notification.severity]}
											</Badge>
											<Badge tone="neutral">
												{NOTIFICATION_TYPE_LABELS[notification.type]}
											</Badge>
											<Badge tone={isUnread ? "info" : "neutral"}>
												{isUnread ? "Sin leer" : "Leída"}
											</Badge>
										</div>
										<h3 className="mt-2 text-card text-text-1">
											{notification.title}
										</h3>
										<p className="mt-1 text-body text-text-2">
											{notification.message}
										</p>
										{reference ? (
											<p className="mt-1 text-small text-text-3">
												{`Referencia: ${reference}`}
											</p>
										) : null}
										<p className="mt-1 text-small text-text-3">
											{formatShortDate(notification.createdAt)}
										</p>
									</div>

									{isUnread ? (
										<Button
											type="button"
											tone="primary"
											onClick={() => handleMarkRead(notification.id)}
											isLoading={
												markRead.isPending &&
												markRead.variables === notification.id
											}
											isDisabled={markRead.isPending}
										>
											Marcar como leída
										</Button>
									) : null}
								</Panel>
							</li>
						);
					})}
				</ul>
			)}
		</Panel>
	);
}
