"use client";

import {
	Badge,
	type BadgeTone,
	Button,
	formatCop,
	formatPercent,
	Money,
} from "@/src/components/ui";

import { BUDGET_HEALTH_STATUS_LABELS } from "../utils/constants";
import type { BudgetHealthStatus, BudgetProgressView } from "../utils/types";
import { BudgetRollover } from "./budget-rollover";

export interface BudgetTableNamedItem {
	id: string;
	name: string;
}

export interface BudgetTableProps {
	items: readonly BudgetProgressView[];
	categories: readonly BudgetTableNamedItem[];
	onEdit?: (budget: BudgetProgressView) => void;
	onArchive?: (budget: BudgetProgressView) => void;
	archivingId?: string | null;
	highlightedBudgetId?: string | null;
}

const STATUS_TONES: Record<BudgetHealthStatus, BadgeTone> = {
	ON_TRACK: "neutral",
	WARNING: "warning",
	EXCEEDED: "danger",
};

const STATUS_BAR_CLASS: Record<BudgetHealthStatus, string> = {
	ON_TRACK: "bg-accent",
	WARNING: "bg-warning",
	EXCEEDED: "bg-danger",
};

const STATUS_ARIA_LABEL: Record<BudgetHealthStatus, string> = {
	ON_TRACK: "en curso",
	WARNING: "en alerta",
	EXCEEDED: "excedido",
};

/** Estado de fila legible en texto, no solo por color (S2, S9). */
function statusText(status: BudgetHealthStatus): string {
	return BUDGET_HEALTH_STATUS_LABELS[status].toLowerCase();
}

function remainingCopy(remainingAmount: number): string {
	if (remainingAmount >= 0) {
		return `quedan ${formatCop(remainingAmount)}`;
	}

	return `${formatCop(Math.abs(remainingAmount))} por encima`;
}

function clampPercent(usagePercent: number): number {
	return Math.max(0, Math.min(100, Math.round(usagePercent)));
}

function totalHealthStatus(usagePercent: number): BudgetHealthStatus {
	if (usagePercent > 100) {
		return "EXCEEDED";
	}

	if (usagePercent >= 90) {
		return "WARNING";
	}

	return "ON_TRACK";
}

function ProgressCell({
	label,
	usagePercent,
	healthStatus,
	remainingAmount,
	projectedSpent,
}: {
	label: string;
	usagePercent: number;
	healthStatus: BudgetHealthStatus;
	remainingAmount: number;
	projectedSpent?: number;
}) {
	const clamped = clampPercent(usagePercent);
	const percentageText = formatPercent(usagePercent);

	return (
		<div>
			<div
				role="progressbar"
				aria-label={`${label}: ${percentageText} consumido, ${STATUS_ARIA_LABEL[healthStatus]}`}
				aria-valuenow={clamped}
				aria-valuemin={0}
				aria-valuemax={100}
				className="h-[5px] overflow-hidden rounded-pill bg-surface-2"
			>
				<div
					className={`h-full rounded-pill ${STATUS_BAR_CLASS[healthStatus]}`}
					style={{ width: `${clamped}%` }}
				/>
			</div>
			<div className="mt-s-1 flex flex-wrap justify-between gap-s-2 text-micro text-text-3">
				<span className="num">{percentageText}</span>
				<span className="num">{remainingCopy(remainingAmount)}</span>
			</div>
			{projectedSpent !== undefined ? (
				<p className="num mt-0.5 text-micro text-text-3">
					Proyección al cierre: {formatCop(projectedSpent)}
				</p>
			) : null}
		</div>
	);
}

/**
 * Listado editable de presupuestos del periodo (S1, S2, S4, S8, S9): gasto,
 * asignado, progreso accesible, estado escrito con texto, desglose de arrastre
 * por fila, acciones Editar/Archivar y fila Total del periodo.
 */
export function BudgetTable({
	items,
	categories,
	onEdit,
	onArchive,
	archivingId = null,
	highlightedBudgetId = null,
}: BudgetTableProps) {
	const categoryNames = new Map(
		categories.map((category) => [category.id, category.name]),
	);
	const resolveName = (item: BudgetProgressView) =>
		categoryNames.get(item.categoryId) ?? item.name;

	const totalAssigned = items.reduce(
		(total, item) => total + item.effectiveLimit,
		0,
	);
	const totalSpent = items.reduce((total, item) => total + item.spentAmount, 0);
	const totalRemaining = totalAssigned - totalSpent;
	const totalPercent =
		totalAssigned > 0 ? (totalSpent / totalAssigned) * 100 : 0;
	const totalStatus = totalHealthStatus(totalPercent);
	const totalStateLabel = statusText(totalStatus);

	return (
		<div className="overflow-x-auto">
			<table className="w-full border-collapse text-small">
				<caption className="sr-only">
					Presupuestos del periodo: gastado, asignado, porcentaje consumido y
					estado escrito con texto además del color
				</caption>
				<thead>
					<tr className="border-b border-border text-left text-micro text-text-3">
						<th scope="col" className="py-s-2 pr-s-3 font-medium">
							Categoría
						</th>
						<th scope="col" className="py-s-2 pr-s-3 text-right font-medium">
							Gastado
						</th>
						<th scope="col" className="py-s-2 pr-s-3 text-right font-medium">
							Asignado
						</th>
						<th scope="col" className="py-s-2 pr-s-3 font-medium">
							Progreso
						</th>
						<th scope="col" className="py-s-2 font-medium">
							Estado
						</th>
					</tr>
				</thead>
				<tbody>
					{items.map((item) => {
						const name = resolveName(item);
						const isHighlighted = highlightedBudgetId === item.id;
						const isArchiving = archivingId === item.id;

						return (
							<tr
								key={item.id}
								id={`budget-row-${item.id}`}
								aria-current={isHighlighted ? "true" : undefined}
								className={`border-b border-border last:border-b-0 ${
									isHighlighted ? "bg-accent/10" : ""
								}`}
							>
								<td className="py-s-3 pr-s-3 align-top text-text-1">{name}</td>
								<td className="py-s-3 pr-s-3 text-right align-top">
									<Money value={item.spentAmount} />
								</td>
								<td className="py-s-3 pr-s-3 text-right align-top">
									<Money value={item.effectiveLimit} />
									<BudgetRollover
										limitAmount={item.limitAmount}
										rolloverAmount={item.rolloverAmount}
										effectiveLimit={item.effectiveLimit}
										className="mt-s-1 justify-end text-right"
									/>
								</td>
								<td className="py-s-3 pr-s-3 align-top">
									<ProgressCell
										label={name}
										usagePercent={item.usagePercent}
										healthStatus={item.healthStatus}
										remainingAmount={item.remainingAmount}
										projectedSpent={item.projectedSpent}
									/>
								</td>
								<td className="py-s-3 align-top">
									<div className="flex flex-col items-start gap-s-2">
										<Badge tone={STATUS_TONES[item.healthStatus]} showDot>
											{statusText(item.healthStatus)}
										</Badge>
										<div className="flex flex-wrap gap-s-1">
											<Button
												type="button"
												tone="ghost"
												isDisabled={isArchiving}
												onClick={() => onEdit?.(item)}
											>
												Editar
											</Button>
											<Button
												type="button"
												tone="ghost"
												isLoading={isArchiving}
												isDisabled={Boolean(archivingId)}
												onClick={() => onArchive?.(item)}
											>
												Archivar
											</Button>
										</div>
									</div>
								</td>
							</tr>
						);
					})}
				</tbody>
				<tfoot>
					<tr className="border-t border-border-strong font-medium">
						<td className="py-s-3 pr-s-3 text-text-1">Total del periodo</td>
						<td className="py-s-3 pr-s-3 text-right">
							<Money value={totalSpent} />
						</td>
						<td className="py-s-3 pr-s-3 text-right">
							<Money value={totalAssigned} />
						</td>
						<td className="py-s-3 pr-s-3">
							<ProgressCell
								label="Total del periodo"
								usagePercent={totalPercent}
								healthStatus={totalStatus}
								remainingAmount={totalRemaining}
							/>
						</td>
						<td className="py-s-3">
							<Badge tone={STATUS_TONES[totalStatus]}>
								{`${formatPercent(totalPercent)} consumido`}
							</Badge>
							<span className="sr-only">{totalStateLabel}</span>
						</td>
					</tr>
				</tfoot>
			</table>
		</div>
	);
}
