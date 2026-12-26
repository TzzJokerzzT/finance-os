"use client";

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

import { formatCop, Money, Panel } from "@/src/components/ui";

import { useMonthlyFlowSeries } from "../hooks/use-analytics";
import type { PeriodSelection } from "../period/period-types";
import { formatMonthKey } from "../utils/format";
import type { MonthlyFlowPointView } from "../utils/types";
import {
	AnalyticsEmpty,
	AnalyticsError,
	AnalyticsLoading,
} from "./analytics-states";
import { ChartTable } from "./chart-table";

const CHART_COLORS = {
	income: "var(--chart-1)",
	expenses: "var(--chart-2)",
	netFlow: "var(--chart-3)",
};

function ChartPoint({
	month,
	income,
	expenses,
	netFlow,
}: MonthlyFlowPointView) {
	return {
		month: formatMonthKey(month),
		income,
		expenses,
		netFlow,
	};
}

/** Visualización de ingresos vs gastos y flujo mensual (S4). */
export function MonthlyFlowSection({
	selection,
}: {
	selection: PeriodSelection;
}) {
	const query = useMonthlyFlowSeries(selection);

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<header>
				<h2 className="text-card text-text-1">Flujo mensual</h2>
				<p className="mt-1.5 text-body text-text-2">
					Ingresos, gastos y flujo neto por mes y moneda, con los valores
					agregados por el servidor.
				</p>
			</header>

			{query.isPending ? (
				<AnalyticsLoading message="Cargando flujo mensual…" />
			) : query.isError ? (
				<AnalyticsError
					message={
						query.error?.message ?? "No pudimos cargar el flujo mensual."
					}
					onRetry={() => void query.refetch()}
				/>
			) : !query.data || query.data.byCurrency.length === 0 ? (
				<AnalyticsEmpty message="No hay datos de flujo mensual para el periodo seleccionado." />
			) : (
				<>
					{query.data.byCurrency.map((series) => (
						<article key={series.currency} className="flex flex-col gap-s-3">
							<div className="flex flex-wrap items-baseline justify-between gap-s-2">
								<h3 className="text-small text-text-1">
									{`Moneda ${series.currency}`}
								</h3>
								<p className="text-micro text-text-3">
									{`Totales: ingresos ${formatCop(series.totals.income)} · gastos ${formatCop(series.totals.expenses)} · flujo ${formatCop(series.totals.netFlow)}`}
								</p>
							</div>
							<div
								role="img"
								aria-label={`Gráfica de flujo mensual de ${series.currency}`}
								className="h-[260px] w-full"
							>
								<ResponsiveContainer width="100%" height={260}>
									<ComposedChart data={series.points.map(ChartPoint)}>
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
											dataKey="income"
											name="Ingresos"
											fill={CHART_COLORS.income}
										/>
										<Bar
											dataKey="expenses"
											name="Gastos"
											fill={CHART_COLORS.expenses}
										/>
										<Line
											type="monotone"
											dataKey="netFlow"
											name="Flujo neto"
											stroke={CHART_COLORS.netFlow}
											strokeWidth={2}
										/>
									</ComposedChart>
								</ResponsiveContainer>
							</div>
						</article>
					))}

					<ChartTable
						caption="Datos de flujo mensual por moneda"
						columns={[
							{ key: "month", label: "Mes" },
							{ key: "currency", label: "Moneda" },
							{ key: "income", label: "Ingresos", align: "right" },
							{ key: "expenses", label: "Gastos", align: "right" },
							{ key: "netFlow", label: "Flujo neto", align: "right" },
						]}
						rows={query.data.byCurrency.flatMap((series) =>
							series.points.map((point) => ({
								id: `${series.currency}-${point.month}`,
								cells: {
									month: formatMonthKey(point.month),
									currency: series.currency,
									income: <Money value={point.income} />,
									expenses: <Money value={point.expenses} />,
									netFlow: <Money value={point.netFlow} />,
								},
							})),
						)}
					/>
				</>
			)}
		</Panel>
	);
}
