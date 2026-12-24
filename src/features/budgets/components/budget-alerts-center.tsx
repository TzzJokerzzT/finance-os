"use client";

import { Badge, type BadgeTone, Button, Panel } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { useMarkAllNotificationsRead } from "../hooks/use-mark-all-notifications-read";
import { useMarkNotificationRead } from "../hooks/use-mark-notification-read";
import { useNotifications } from "../hooks/use-notifications";
import { NOTIFICATION_SEVERITY_LABELS } from "../utils/constants";
import type { NotificationSeverity, NotificationView } from "../utils/types";

const LIST_ERROR_FALLBACK_MESSAGE =
	"No pudimos cargar las alertas de presupuesto.";
const MARK_READ_ERROR_FALLBACK_MESSAGE =
	"No pudimos marcar la alerta como leída.";
const MARK_ALL_ERROR_FALLBACK_MESSAGE =
	"No pudimos marcar las alertas como leídas.";

const MONTHS = [
	"ene",
	"feb",
	"mar",
	"abr",
	"may",
	"jun",
	"jul",
	"ago",
	"sep",
	"oct",
	"nov",
	"dic",
];

/** Fecha visible del diseño: `15 nov 2026`, sin depender de la zona horaria. */
function formatDate(iso: string): string {
	const [datePart] = iso.split("T");
	const parts = datePart?.split("-") ?? [];
	const year = parts[0];
	const month = parts[1];
	const day = parts[2];

	if (!year || !month || !day) {
		return iso;
	}

	const monthLabel = MONTHS[Number(month) - 1];

	return monthLabel ? `${Number(day)} ${monthLabel} ${year}` : iso;
}

function numericValue(value: unknown): number | undefined {
	if (typeof value === "number" && Number.isFinite(value)) {
		return value;
	}

	if (typeof value === "string" && value.trim() !== "") {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : undefined;
	}

	return undefined;
}

/** Umbral de la alerta: metadata, dedupeKey `budget:{id}:{threshold}` o uso. */
function resolveThreshold(notification: NotificationView): number | undefined {
	const fromMetadata = numericValue(notification.metadata?.threshold);
	if (fromMetadata !== undefined) {
		return fromMetadata;
	}

	const segments = notification.dedupeKey.split(":");
	const fromDedupeKey = numericValue(segments[segments.length - 1]);
	if (fromDedupeKey !== undefined) {
		return fromDedupeKey;
	}

	return numericValue(notification.metadata?.usagePercent);
}

/** Presupuesto enlazado: `metadata.budgetId` o `referenceId`. */
function resolveBudgetId(notification: NotificationView): string | undefined {
	const fromMetadata = notification.metadata?.budgetId;

	if (typeof fromMetadata === "string" && fromMetadata.trim() !== "") {
		return fromMetadata;
	}

	return notification.referenceId ?? undefined;
}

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

/**
 * Centro de alertas de presupuesto (S3, S7, S9): muestra las notificaciones de
 * umbral alcanzado con su severidad, fecha y estado de lectura, permite marcar
 * una o todas como leídas y abrir el presupuesto asociado.
 */
export function BudgetAlertsCenter({
	onSelectBudget,
}: {
	onSelectBudget?: (budgetId: string) => void;
}) {
	const { data, isPending, isError, error, refetch } = useNotifications({
		type: "BUDGET_THRESHOLD",
		limit: 50,
	});
	const markRead = useMarkNotificationRead();
	const markAllRead = useMarkAllNotificationsRead();
	const items = data?.items ?? [];
	const unreadCount = items.filter((item) => item.readAt === null).length;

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

		markAllRead.mutate(
			{ type: "BUDGET_THRESHOLD" },
			{
				onSuccess: () => showToast("Alertas marcadas como leídas", "success"),
				onError: (markAllError) =>
					showToast(
						markAllError.message ?? MARK_ALL_ERROR_FALLBACK_MESSAGE,
						"error",
					),
			},
		);
	};

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div className="flex flex-wrap items-start justify-between gap-s-3">
				<div>
					<h2 className="text-card text-text-1">Alertas de presupuesto</h2>
					<p className="mt-1.5 text-body text-text-2">{unreadCount} sin leer</p>
				</div>
				<Button
					type="button"
					tone="secondary"
					onClick={handleMarkAllRead}
					isLoading={markAllRead.isPending}
					isDisabled={
						isPending || isError || unreadCount === 0 || markAllRead.isPending
					}
				>
					Marcar todas como leídas
				</Button>
			</div>

			{isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						Cargando alertas…
					</output>
				</Panel>
			) : isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						{error?.message ?? LIST_ERROR_FALLBACK_MESSAGE}
					</p>
					<Button type="button" onClick={() => void refetch()}>
						Reintentar
					</Button>
				</Panel>
			) : items.length === 0 ? (
				<Panel as="section" className="text-center">
					<p className="text-card text-text-1">
						No hay alertas de presupuesto.
					</p>
				</Panel>
			) : (
				<ul className="flex flex-col gap-s-3">
					{items.map((notification) => {
						const threshold = resolveThreshold(notification);
						const budgetId = resolveBudgetId(notification);
						const isUnread = notification.readAt === null;

						return (
							<li key={notification.id}>
								<Panel
									as="article"
									className="flex flex-col gap-s-3 sm:flex-row sm:items-start sm:justify-between"
								>
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-s-2">
											<Badge tone={severityTone(notification.severity)}>
												{NOTIFICATION_SEVERITY_LABELS[notification.severity] ??
													notification.severity}
											</Badge>
											{threshold !== undefined ? (
												<Badge tone="neutral">
													{`Umbral alcanzado: ${threshold} %`}
												</Badge>
											) : null}
											{isUnread ? <Badge tone="info">Sin leer</Badge> : null}
										</div>
										<h3 className="mt-2 text-card text-text-1">
											{notification.title}
										</h3>
										<p className="mt-1 text-body text-text-2">
											{notification.message}
										</p>
										<p className="mt-1 text-small text-text-3">
											{formatDate(notification.createdAt)}
										</p>
									</div>

									<div className="flex flex-wrap gap-s-2 sm:justify-end">
										<Button
											type="button"
											tone="secondary"
											onClick={() => {
												if (budgetId) {
													onSelectBudget?.(budgetId);
												}
											}}
											isDisabled={!budgetId || !onSelectBudget}
										>
											Ver presupuesto
										</Button>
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
									</div>
								</Panel>
							</li>
						);
					})}
				</ul>
			)}
		</Panel>
	);
}
