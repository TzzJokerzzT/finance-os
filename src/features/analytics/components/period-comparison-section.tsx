"use client";

import { useState } from "react";
import {
	Bar,
	BarChart,
	CartesianGrid,
	Legend,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

import { formatCop, Money, Panel, Select } from "@/src/components/ui";

import { useComparePeriods } from "../hooks/use-analytics";
import type { PeriodSelection } from "../period/period-types";
import { COMPARISON_MODE_OPTIONS } from "../utils/constants";
import { formatDeltaText } from "../utils/format";
import type { ComparisonMode, MetricDeltaView } from "../utils/types";
import {
	AnalyticsEmpty,
	AnalyticsError,
	AnalyticsLoading,
} from "./analytics-states";
import { ChartTable } from "./chart-table";

const COMPARISON_MODE_IDS = new Set<string>(
	COMPARISON_MODE_OPTIONS.map((option) => option.id),
);

interface ComparisonRow {
	metric: string;
	current: number;
	previous: number;
	delta: MetricDeltaView;
}

function metricRows(currencyData: {
	income: MetricDeltaView;
	expenses: MetricDeltaView;
	netFlow: MetricDeltaView;
	netWorthEnd: MetricDeltaView;
}): ComparisonRow[] {
	return [
		{ metric: "Ingresos", ...currencyData.income },
		{ metric: "Gastos", ...currencyData.expenses },
		{ metric: "Flujo neto", ...currencyData.netFlow },
		{ metric: "Patrimonio al cierre", ...currencyData.netWorthEnd },
	].map((row) => ({
		metric: row.metric,
		current: row.current,
		previous: row.previous,
		delta: {
			current: row.current,
			previous: row.previous,
			absoluteDelta: row.absoluteDelta,
			percentageDelta: row.percentageDelta,
			direction: row.direction,
		},
	}));
}

/** Comparación de periodos con deltas por moneda sin mezclarlas (S4). */
export function PeriodComparisonSection({
	selection,
}: {
	selection: PeriodSelection;
}) {
	const [mode, setMode] = useState<ComparisonMode>("PREVIOUS_PERIOD");
	const query = useComparePeriods(selection, { mode });

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<header>
				<h2 className="text-card text-text-1">Comparación de periodos</h2>
				<p className="mt-1.5 text-body text-text-2">
					Variación de ingresos, gastos, flujo neto y patrimonio frente al
					periodo de comparación, sin mezclar monedas.
				</p>
			</header>

			<div className="w-56">
				<Select
					label="Modo de comparación"
					name="comparison-mode"
					options={COMPARISON_MODE_OPTIONS}
					value={mode}
					onValueChange={(value) => {
						if (typeof value === "string" && COMPARISON_MODE_IDS.has(value)) {
							setMode(value as ComparisonMode);
						}
					}}
				/>
			</div>

			{query.isPending ? (
				<AnalyticsLoading message="Cargando comparación de periodos…" />
			) : query.isError ? (
				<AnalyticsError
					message={
						query.error?.message ??
						"No pudimos cargar la comparación de periodos."
					}
					onRetry={() => void query.refetch()}
				/>
			) : !query.data ||
				(query.data.byCurrency.length === 0 &&
					query.data.byCategory.length === 0) ? (
				<AnalyticsEmpty message="No hay datos para comparar en el periodo seleccionado." />
			) : (
				<>
					{query.data.byCurrency.map((currencyData) => {
						const rows = metricRows(currencyData);

						return (
							<article
								key={currencyData.currency}
								className="flex flex-col gap-s-3"
							>
								<h3 className="text-small text-text-1">
									{`Moneda ${currencyData.currency}`}
								</h3>
								<div
									role="img"
									aria-label={`Gráfica de comparación de ${currencyData.currency}`}
									className="h-[260px] w-full"
								>
									<ResponsiveContainer width="100%" height={260}>
										<BarChart
											data={rows.map((row) => ({
												metric: row.metric,
												current: row.current,
												previous: row.previous,
											}))}
										>
											<CartesianGrid stroke="var(--grid)" vertical={false} />
											<XAxis
												dataKey="metric"
												stroke="var(--text-3)"
												fontSize={12}
											/>
											<YAxis
												stroke="var(--text-3)"
												fontSize={12}
												tickFormatter={(value) => formatCop(Number(value))}
											/>
											<Tooltip
												formatter={(value) => formatCop(Number(value))}
											/>
											<Legend />
											<Bar
												dataKey="current"
												name="Periodo actual"
												fill="var(--chart-1)"
											/>
											<Bar
												dataKey="previous"
												name="Periodo anterior"
												fill="var(--chart-4)"
											/>
										</BarChart>
									</ResponsiveContainer>
								</div>

								<ChartTable
									caption={`Variaciones de ${currencyData.currency}`}
									columns={[
										{ key: "metric", label: "Métrica" },
										{ key: "current", label: "Actual", align: "right" },
										{ key: "previous", label: "Anterior", align: "right" },
										{ key: "delta", label: "Variación" },
									]}
									rows={rows.map((row) => ({
										id: `${currencyData.currency}-${row.metric}`,
										cells: {
											metric: row.metric,
											current: <Money value={row.current} />,
											previous: <Money value={row.previous} />,
											delta: formatDeltaText(row.delta),
										},
									}))}
								/>
							</article>
						);
					})}

					{query.data.byCategory.length > 0 ? (
						<ChartTable
							caption="Variaciones por categoría"
							columns={[
								{ key: "category", label: "Categoría" },
								{ key: "currency", label: "Moneda" },
								{ key: "current", label: "Actual", align: "right" },
								{ key: "previous", label: "Anterior", align: "right" },
								{ key: "delta", label: "Variación" },
							]}
							rows={query.data.byCategory.map((item) => ({
								id: `${item.currency}-${item.categoryId}`,
								cells: {
									category: item.categoryName,
									currency: item.currency,
									current: <Money value={item.delta.current} />,
									previous: <Money value={item.delta.previous} />,
									delta: formatDeltaText(item.delta),
								},
							}))}
						/>
					) : null}
				</>
			)}
		</Panel>
	);
}
