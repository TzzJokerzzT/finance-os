"use client";

import type { BadgeTone } from "@/src/components/ui";
import {
	Badge,
	Button,
	formatCop,
	formatPercent,
	Panel,
} from "@/src/components/ui";
import { useWorkspaceTimezone } from "@/src/features/workspaces/hooks/use-workspace";
import { instantToDateOnlyInTimeZone } from "@/src/utils/zoned-date";

import {
	monthsRemaining,
	suggestedMonthlyContribution,
} from "../utils/goal-payload";
import type { GoalStatus, SavingsGoalView } from "../utils/types";

const MONTHS_LONG = [
	"enero",
	"febrero",
	"marzo",
	"abril",
	"mayo",
	"junio",
	"julio",
	"agosto",
	"septiembre",
	"octubre",
	"noviembre",
	"diciembre",
];

const CARD_STATUS_LABELS: Record<GoalStatus, string> = {
	ACTIVE: "En curso",
	COMPLETED: "Cumplida",
	PAUSED: "Pausada",
	CANCELLED: "Cancelada",
};

const STATUS_TONE: Record<GoalStatus, BadgeTone> = {
	ACTIVE: "info",
	COMPLETED: "success",
	PAUSED: "warning",
	CANCELLED: "neutral",
};

const RING_RADIUS = 44;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function isoDateParts(iso: string): {
	year: string;
	month: string;
	day: string;
} | null {
	const [datePart] = iso.split("T");
	const parts = datePart?.split("-") ?? [];
	const year = parts[0];
	const month = parts[1];
	const day = parts[2];

	if (!year || !month || !day) {
		return null;
	}

	return { year, month, day };
}

/**
 * `1 de enero de 2026`. Los instantes con hora (`createdAt`, `updatedAt`) se
 * convierten a la fecha local del espacio antes de formatear (KAN-328); las
 * fechas sin hora se dejan tal cual para no cambiarles el día.
 */
function formatLongDate(iso: string, timeZone?: string): string {
	const dateOnly = iso.includes("T")
		? (instantToDateOnlyInTimeZone(iso, timeZone) ?? iso)
		: iso;
	const parts = isoDateParts(dateOnly);

	if (!parts) {
		return iso;
	}

	const monthLabel = MONTHS_LONG[Number(parts.month) - 1];

	return monthLabel
		? `${Number(parts.day)} de ${monthLabel} de ${parts.year}`
		: iso;
}

/** `julio de 2027`, sin depender de la zona horaria. */
function formatMonthYear(iso: string): string {
	const parts = isoDateParts(iso);

	if (!parts) {
		return iso;
	}

	const monthLabel = MONTHS_LONG[Number(parts.month) - 1];

	return monthLabel ? `${monthLabel} de ${parts.year}` : iso;
}

function targetDateLabel(goal: SavingsGoalView, timeZone?: string): string {
	if (goal.status === "COMPLETED") {
		if (goal.updatedAt) {
			return `Cerrada el ${formatLongDate(goal.updatedAt, timeZone)}`;
		}

		return goal.targetDate ? formatMonthYear(goal.targetDate) : "—";
	}

	if (!goal.targetDate) {
		return "—";
	}

	const label = formatMonthYear(goal.targetDate);
	const months = monthsRemaining(goal.targetDate);

	if (months === null) {
		return label;
	}

	return `${label} · faltan ${months} mes${months === 1 ? "" : "es"}`;
}

function resolveSuggestedContribution(goal: SavingsGoalView): number | null {
	if (goal.suggestedMonthlyContribution !== null) {
		return goal.suggestedMonthlyContribution;
	}

	if (!goal.targetDate) {
		return null;
	}

	return suggestedMonthlyContribution(goal.remainingAmount, goal.targetDate);
}

export interface GoalCardProps {
	goal: SavingsGoalView;
	accountName?: string;
	onContribute?: () => void;
	onShowContributions?: () => void;
	onEdit?: () => void;
	selected?: boolean;
}

/**
 * Tarjeta de meta de ahorro (S1, S3, S5): anillo de progreso accesible con
 * porcentaje visible, estado escrito, monto restante, fecha objetivo, aporte
 * mensual sugerido y cuenta asociada, con acciones de aportar, ver aportes y
 * editar.
 */
export function GoalCard({
	goal,
	accountName,
	onContribute,
	onShowContributions,
	onEdit,
	selected = false,
}: GoalCardProps) {
	const timeZone = useWorkspaceTimezone();
	const progressPercent = Math.min(Math.max(goal.progressPercent, 0), 100);
	const ringDash = (progressPercent / 100) * RING_CIRCUMFERENCE;
	const suggestedAmount = resolveSuggestedContribution(goal);
	const suggestedLabel =
		suggestedAmount !== null && suggestedAmount > 0
			? formatCop(suggestedAmount)
			: "—";

	return (
		<article aria-current={selected ? "true" : undefined}>
			<Panel className="flex h-full flex-col gap-s-4">
				<div className="flex items-start justify-between gap-s-3">
					<div className="flex flex-col gap-s-1">
						<h3 className="text-card text-text-1">{goal.name}</h3>
						<p className="text-small text-text-3">
							Creada el {formatLongDate(goal.createdAt, timeZone)}
						</p>
					</div>
					<Badge tone={STATUS_TONE[goal.status]}>
						{CARD_STATUS_LABELS[goal.status]}
					</Badge>
				</div>

				<div className="flex items-center gap-s-4">
					<svg
						width="104"
						height="104"
						viewBox="0 0 104 104"
						role="progressbar"
						aria-label={`Progreso de ${goal.name}`}
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={progressPercent}
					>
						<g transform="rotate(-90 52 52)" fill="none" strokeWidth="8">
							<circle
								cx="52"
								cy="52"
								r={RING_RADIUS}
								className="stroke-surface-2"
							/>
							<circle
								cx="52"
								cy="52"
								r={RING_RADIUS}
								className="stroke-accent"
								strokeLinecap="round"
								strokeDasharray={`${ringDash} ${RING_CIRCUMFERENCE - ringDash}`}
							/>
						</g>
						<text
							x="52"
							y="50"
							textAnchor="middle"
							className="fill-text-1 text-card font-semibold"
						>
							{formatPercent(progressPercent)}
						</text>
						<text
							x="52"
							y="65"
							textAnchor="middle"
							className="fill-text-3 text-micro"
						>
							del objetivo
						</text>
					</svg>

					<div className="flex min-w-0 flex-col gap-s-1">
						<p className="num text-card text-text-1">
							{formatCop(goal.accumulatedAmount)}
						</p>
						<p className="num text-small text-text-2">
							{`${formatCop(goal.accumulatedAmount)} de ${formatCop(goal.targetAmount)} · ${formatPercent(goal.progressPercent)}`}
						</p>
					</div>
				</div>

				<dl className="flex flex-col divide-y divide-border border-t border-border">
					<div className="flex items-baseline justify-between gap-s-3 py-s-2">
						<dt className="text-small text-text-3">Restante</dt>
						<dd className="num text-small text-text-1">
							{formatCop(goal.remainingAmount)}
						</dd>
					</div>
					<div className="flex items-baseline justify-between gap-s-3 py-s-2">
						<dt className="text-small text-text-3">Fecha objetivo</dt>
						<dd className="text-right text-small text-text-1">
							{targetDateLabel(goal, timeZone)}
						</dd>
					</div>
					<div className="flex items-baseline justify-between gap-s-3 py-s-2">
						<dt className="text-small text-text-3">Aporte mensual sugerido</dt>
						<dd className="num text-small text-text-1">{suggestedLabel}</dd>
					</div>
					<div className="flex items-baseline justify-between gap-s-3 py-s-2">
						<dt className="text-small text-text-3">Cuenta asociada</dt>
						<dd className="text-right text-small text-text-1">
							{accountName || "—"}
						</dd>
					</div>
				</dl>

				<div className="mt-auto flex flex-wrap gap-s-2">
					<Button type="button" onClick={() => onContribute?.()}>
						Aportar
					</Button>
					<Button
						type="button"
						tone="secondary"
						onClick={() => onShowContributions?.()}
					>
						Ver aportes
					</Button>
					<Button type="button" tone="secondary" onClick={() => onEdit?.()}>
						Editar
					</Button>
				</div>
			</Panel>
		</article>
	);
}
