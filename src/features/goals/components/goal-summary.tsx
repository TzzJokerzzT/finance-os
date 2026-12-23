"use client";

import { formatCop, formatPercent, Money, Panel } from "@/src/components/ui";

import type { SavingsGoalView } from "../utils/types";

export interface GoalSummaryProps {
	goals: readonly SavingsGoalView[];
}

/**
 * Resumen de metas de ahorro (S1, S5): ahorro acumulado, porcentaje del
 * objetivo total y conteo de metas en curso, cumplidas y pausadas.
 */
export function GoalSummary({ goals }: GoalSummaryProps) {
	const totalAccumulated = goals.reduce(
		(total, goal) => total + goal.accumulatedAmount,
		0,
	);
	const totalTarget = goals.reduce(
		(total, goal) => total + goal.targetAmount,
		0,
	);
	const totalPercent =
		totalTarget > 0 ? (totalAccumulated / totalTarget) * 100 : 0;
	const activeCount = goals.filter((goal) => goal.status === "ACTIVE").length;
	const completedCount = goals.filter(
		(goal) => goal.status === "COMPLETED",
	).length;
	const pausedCount = goals.filter((goal) => goal.status === "PAUSED").length;

	return (
		<section aria-label="Resumen de metas de ahorro">
			<Panel className="grid gap-s-4 sm:grid-cols-2 xl:grid-cols-4">
				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Ahorro acumulado</p>
					<p className="num text-card text-text-1">
						<Money value={totalAccumulated} />
					</p>
					<p className="text-micro text-text-3">
						{formatPercent(totalPercent)} del objetivo
					</p>
					<p className="text-micro text-text-3">
						de {formatCop(totalTarget)} objetivo
					</p>
				</div>

				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Metas en curso</p>
					<p className="num text-card text-text-1">{activeCount}</p>
				</div>

				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Metas cumplidas</p>
					<p className="num text-card text-text-1">{completedCount}</p>
				</div>

				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Metas pausadas</p>
					<p className="num text-card text-text-1">{pausedCount}</p>
				</div>
			</Panel>
		</section>
	);
}
