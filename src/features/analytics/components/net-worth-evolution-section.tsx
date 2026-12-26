"use client";

import { useState } from "react";
import {
	CartesianGrid,
	Legend,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

import { formatCop, Money, Panel, Select } from "@/src/components/ui";

import { useNetWorthEvolution } from "../hooks/use-analytics";
import type { PeriodSelection } from "../period/period-types";
import { GRANULARITY_LABELS, GRANULARITY_OPTIONS } from "../utils/constants";
import { formatShortDate } from "../utils/format";
import type { NetWorthGranularity } from "../utils/types";
import {
	AnalyticsEmpty,
	AnalyticsError,
	AnalyticsLoading,
} from "./analytics-states";
import { ChartTable } from "./chart-table";

const GRANULARITY_IDS = new Set<string>(
	GRANULARITY_OPTIONS.map((option) => option.id),
);

/** Evolución del patrimonio con selector de granularidad (S4). */
export function NetWorthEvolutionSection({
	selection,
}: {
	selection: PeriodSelection;
}) {
	const [granularity, setGranularity] = useState<NetWorthGranularity>("AUTO");
	const query = useNetWorthEvolution(selection, { granularity });

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<header>
				<h2 className="text-card text-text-1">Evolución del patrimonio</h2>
				<p className="mt-1.5 text-body text-text-2">
					Activos, pasivos y patrimonio neto a lo largo del periodo según la
					granularidad elegida.
				</p>
			</header>

			<div className="w-56">
				<Select
					label="Granularidad"
					name="granularity"
					options={GRANULARITY_OPTIONS}
					value={granularity}
					onValueChange={(value) => {
						if (typeof value === "string" && GRANULARITY_IDS.has(value)) {
							setGranularity(value as NetWorthGranularity);
						}
					}}
				/>
			</div>

			{query.isPending ? (
				<AnalyticsLoading message="Cargando evolución del patrimonio…" />
			) : query.isError ? (
				<AnalyticsError
					message={
						query.error?.message ??
						"No pudimos cargar la evolución del patrimonio."
					}
					onRetry={() => void query.refetch()}
				/>
			) : !query.data || query.data.byCurrency.length === 0 ? (
				<AnalyticsEmpty message="No hay datos de patrimonio para el periodo seleccionado." />
			) : (
				<>
					<p className="text-micro text-text-3">
						{`Granularidad aplicada: ${GRANULARITY_LABELS[query.data.granularity]}`}
					</p>
					{query.data.byCurrency.map((series) => (
						<article key={series.currency} className="flex flex-col gap-s-3">
							<h3 className="text-small text-text-1">
								{`Moneda ${series.currency}`}
							</h3>
							<div
								role="img"
								aria-label={`Gráfica de evolución del patrimonio de ${series.currency}`}
								className="h-[260px] w-full"
							>
								<ResponsiveContainer width="100%" height={260}>
									<LineChart
										data={series.points.map((point) => ({
											date: formatShortDate(point.date),
											totalAssets: point.totalAssets,
											totalLiabilities: point.totalLiabilities,
											netWorth: point.netWorth,
										}))}
									>
										<CartesianGrid stroke="var(--grid)" vertical={false} />
										<XAxis
											dataKey="date"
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
										<Line
											type="monotone"
											dataKey="totalAssets"
											name="Activos"
											stroke="var(--chart-1)"
											strokeWidth={2}
										/>
										<Line
											type="monotone"
											dataKey="totalLiabilities"
											name="Pasivos"
											stroke="var(--chart-2)"
											strokeWidth={2}
										/>
										<Line
											type="monotone"
											dataKey="netWorth"
											name="Patrimonio neto"
											stroke="var(--chart-3)"
											strokeWidth={2}
										/>
									</LineChart>
								</ResponsiveContainer>
							</div>
						</article>
					))}

					<ChartTable
						caption="Datos de evolución del patrimonio por moneda"
						columns={[
							{ key: "date", label: "Fecha" },
							{ key: "currency", label: "Moneda" },
							{ key: "assets", label: "Activos", align: "right" },
							{ key: "liabilities", label: "Pasivos", align: "right" },
							{ key: "netWorth", label: "Patrimonio neto", align: "right" },
						]}
						rows={query.data.byCurrency.flatMap((series) =>
							series.points.map((point) => ({
								id: `${series.currency}-${point.date}`,
								cells: {
									date: formatShortDate(point.date),
									currency: series.currency,
									assets: <Money value={point.totalAssets} />,
									liabilities: <Money value={point.totalLiabilities} />,
									netWorth: <Money value={point.netWorth} />,
								},
							})),
						)}
					/>
				</>
			)}
		</Panel>
	);
}
