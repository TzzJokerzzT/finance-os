"use client";

import { ProgressBar } from "@heroui/react";
import {
	Bar,
	CartesianGrid,
	ComposedChart,
	Legend,
	Line,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

import {
	Badge,
	formatCop,
	formatPercent,
	Money,
	Panel,
} from "@/src/components/ui";

import { useSavingsProgress } from "../hooks/use-analytics";
import type { PeriodSelection } from "../period/period-types";
import { formatMonthKey, formatShortDate } from "../utils/format";
import type { SavingsGoalProgressItemView } from "../utils/types";
import {
	AnalyticsEmpty,
	AnalyticsError,
	AnalyticsLoading,
} from "./analytics-states";
import { ChartTable } from "./chart-table";

const GOAL_STATUS_LABELS: Record<
	SavingsGoalProgressItemView["status"],
	string
> = {
	ACTIVE: "Activa",
	COMPLETED: "Cumplida",
	PAUSED: "Pausada",
	CANCELLED: "Cancelada",
};

/** Progreso de ahorro: metas con barra y línea de tiempo (S4). */
export function SavingsProgressSection({
	selection,
}: {
	selection: PeriodSelection;
}) {
	const query = useSavingsProgress(selection);

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<header>
				<h2 className="text-card text-text-1">Progreso de ahorro</h2>
				<p className="mt-1.5 text-body text-text-2">
					Avance de cada meta de ahorro y evolución acumulada de aportes y
					retiros por moneda.
				</p>
			</header>

			{query.isPending ? (
				<AnalyticsLoading message="Cargando progreso de ahorro…" />
			) : query.isError ? (
				<AnalyticsError
					message={
						query.error?.message ?? "No pudimos cargar el progreso de ahorro."
					}
					onRetry={() => void query.refetch()}
				/>
			) : !query.data || query.data.byCurrency.length === 0 ? (
				<AnalyticsEmpty message="No hay metas de ahorro con datos en el periodo seleccionado." />
			) : (
				<>
					{query.data.byCurrency.map((series) => (
						<article key={series.currency} className="flex flex-col gap-s-3">
							<div className="flex flex-wrap items-baseline justify-between gap-s-2">
								<h3 className="text-small text-text-1">
									{`Moneda ${series.currency}`}
								</h3>
								<p className="num text-micro text-text-3">
									{`Meta total ${formatCop(series.totalTarget)} · Acumulado ${formatCop(series.totalAccumulated)} · Avance ${formatPercent(series.overallProgressPercent)}`}
								</p>
							</div>

							<ul className="flex flex-col gap-s-3">
								{series.goals.map((goal) => (
									<li key={goal.id}>
										<div className="flex flex-wrap items-center justify-between gap-s-2">
											<span className="text-body text-text-1">{goal.name}</span>
											<Badge tone="neutral">
												{GOAL_STATUS_LABELS[goal.status] ?? goal.status}
											</Badge>
										</div>
										<ProgressBar
											aria-label={`Progreso de ${goal.name}: ${formatPercent(goal.progressPercent)}`}
											value={Math.min(goal.progressPercent, 100)}
											maxValue={100}
											color="accent"
											className="mt-s-1 gap-s-1"
										>
											<ProgressBar.Output className="num text-micro text-text-2">
												{`${formatCop(goal.accumulatedAmount)} / ${formatCop(goal.targetAmount)} · ${formatPercent(goal.progressPercent)}`}
											</ProgressBar.Output>
											<ProgressBar.Track className="h-[5px] rounded-pill bg-surface-2">
												<ProgressBar.Fill className="rounded-pill" />
											</ProgressBar.Track>
										</ProgressBar>
										{goal.targetDate ? (
											<p className="mt-1 text-micro text-text-3">
												{`Fecha objetivo: ${formatShortDate(goal.targetDate)}`}
											</p>
										) : null}
									</li>
								))}
							</ul>

							<div
								role="img"
								aria-label={`Gráfica de línea de tiempo de ahorro de ${series.currency}`}
								className="h-[260px] w-full"
							>
								<ResponsiveContainer width="100%" height={260}>
									<ComposedChart
										data={series.timeline.map((point) => ({
											month: formatMonthKey(point.month),
											contributed: point.contributed,
											withdrawn: point.withdrawn,
											cumulative: point.cumulative,
										}))}
									>
										<CartesianGrid stroke="var(--grid)" vertical={false} />
										<XAxis
											dataKey="month"
											stroke="var(--text-3)"
											fontSize={12}
										/>
										<YAxis
											stroke="var(--text-3)"
											fontSize={12}
											tickFormatter={(value) => formatCop(Number(value))}
										/>
										<Tooltip formatter={(value) => formatCop(Number(value))} />
										<Legend />
										<Bar
											dataKey="contributed"
											name="Aportes"
											fill="var(--chart-1)"
										/>
										<Bar
											dataKey="withdrawn"
											name="Retiros"
											fill="var(--chart-2)"
										/>
										<Line
											type="monotone"
											dataKey="cumulative"
											name="Acumulado"
											stroke="var(--chart-3)"
											strokeWidth={2}
										/>
									</ComposedChart>
								</ResponsiveContainer>
							</div>
						</article>
					))}

					<ChartTable
						caption="Metas de ahorro por moneda"
						columns={[
							{ key: "name", label: "Meta" },
							{ key: "currency", label: "Moneda" },
							{ key: "target", label: "Objetivo", align: "right" },
							{ key: "accumulated", label: "Acumulado", align: "right" },
							{ key: "remaining", label: "Restante", align: "right" },
							{ key: "progress", label: "Avance", align: "right" },
							{ key: "targetDate", label: "Fecha objetivo" },
							{ key: "status", label: "Estado" },
						]}
						rows={query.data.byCurrency.flatMap((series) =>
							series.goals.map((goal) => ({
								id: `${series.currency}-${goal.id}`,
								cells: {
									name: goal.name,
									currency: series.currency,
									target: <Money value={goal.targetAmount} />,
									accumulated: <Money value={goal.accumulatedAmount} />,
									remaining: <Money value={goal.remainingAmount} />,
									progress: formatPercent(goal.progressPercent),
									targetDate: goal.targetDate
										? formatShortDate(goal.targetDate)
										: "Sin fecha",
									status: GOAL_STATUS_LABELS[goal.status] ?? goal.status,
								},
							})),
						)}
					/>

					<ChartTable
						caption="Línea de tiempo de ahorro por moneda"
						columns={[
							{ key: "month", label: "Mes" },
							{ key: "currency", label: "Moneda" },
							{ key: "contributed", label: "Aportes", align: "right" },
							{ key: "withdrawn", label: "Retiros", align: "right" },
							{ key: "net", label: "Neto", align: "right" },
							{ key: "cumulative", label: "Acumulado", align: "right" },
						]}
						rows={query.data.byCurrency.flatMap((series) =>
							series.timeline.map((point) => ({
								id: `${series.currency}-${point.month}`,
								cells: {
									month: formatMonthKey(point.month),
									currency: series.currency,
									contributed: <Money value={point.contributed} />,
									withdrawn: <Money value={point.withdrawn} />,
									net: <Money value={point.net} />,
									cumulative: <Money value={point.cumulative} />,
								},
							})),
						)}
					/>
				</>
			)}
		</Panel>
	);
}
