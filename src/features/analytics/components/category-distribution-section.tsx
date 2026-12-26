"use client";

import { useState } from "react";
import {
	Bar,
	BarChart,
	CartesianGrid,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

import {
	Button,
	formatCop,
	formatPercent,
	Money,
	Panel,
} from "@/src/components/ui";

import { useCategoryDistribution } from "../hooks/use-analytics";
import type { PeriodSelection } from "../period/period-types";
import type { CategoryDistributionType } from "../utils/types";
import {
	AnalyticsEmpty,
	AnalyticsError,
	AnalyticsLoading,
} from "./analytics-states";
import { ChartTable } from "./chart-table";

const TYPE_OPTIONS: ReadonlyArray<{
	id: CategoryDistributionType;
	label: string;
}> = [
	{ id: "EXPENSE", label: "Gasto" },
	{ id: "INCOME", label: "Ingreso" },
];

/** Distribución por categoría con alternador Gasto/Ingreso (S4). */
export function CategoryDistributionSection({
	selection,
}: {
	selection: PeriodSelection;
}) {
	const [type, setType] = useState<CategoryDistributionType>("EXPENSE");
	const query = useCategoryDistribution(selection, { type });

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<header>
				<h2 className="text-card text-text-1">Distribución por categoría</h2>
				<p className="mt-1.5 text-body text-text-2">
					Participación de cada categoría en el total del periodo, con
					alternador entre gastos e ingresos.
				</p>
			</header>

			<fieldset
				aria-label="Tipo de distribución"
				className="flex flex-wrap gap-s-2 border-0 p-0"
			>
				{TYPE_OPTIONS.map((option) => {
					const isActive = type === option.id;

					return (
						<Button
							key={option.id}
							type="button"
							tone={isActive ? "primary" : "secondary"}
							aria-pressed={isActive}
							onClick={() => setType(option.id)}
						>
							{option.label}
						</Button>
					);
				})}
			</fieldset>

			{query.isPending ? (
				<AnalyticsLoading message="Cargando distribución por categoría…" />
			) : query.isError ? (
				<AnalyticsError
					message={
						query.error?.message ??
						"No pudimos cargar la distribución por categoría."
					}
					onRetry={() => void query.refetch()}
				/>
			) : !query.data || query.data.byCurrency.length === 0 ? (
				<AnalyticsEmpty message="No hay datos de categorías para este tipo en el periodo seleccionado." />
			) : (
				<>
					{query.data.byCurrency.map((series) => (
						<article key={series.currency} className="flex flex-col gap-s-3">
							<div className="flex flex-wrap items-baseline justify-between gap-s-2">
								<h3 className="text-small text-text-1">
									{`Moneda ${series.currency}`}
								</h3>
								<p className="num text-micro text-text-3">
									{`Total: ${formatCop(series.totalAmount)}`}
								</p>
							</div>
							<div
								role="img"
								aria-label={`Gráfica de distribución por categoría de ${series.currency}`}
								className="h-[260px] w-full"
							>
								<ResponsiveContainer width="100%" height={260}>
									<BarChart
										layout="vertical"
										data={series.items.map((item) => ({
											name: item.categoryName,
											amount: item.amount,
											percentage: item.percentage,
										}))}
										margin={{ left: 24, right: 24 }}
									>
										<CartesianGrid stroke="var(--grid)" horizontal={false} />
										<XAxis
											type="number"
											stroke="var(--text-3)"
											fontSize={12}
											tickFormatter={(value) => formatCop(Number(value))}
										/>
										<YAxis
											type="category"
											dataKey="name"
											stroke="var(--text-3)"
											fontSize={12}
											width={110}
										/>
										<Tooltip
											formatter={(value, name, item) => {
												if (name === "amount") {
													const percentage = Number(
														(
															item?.payload as
																| { percentage?: number }
																| undefined
														)?.percentage ?? 0,
													);
													return `${formatCop(Number(value))} · ${formatPercent(percentage)}`;
												}
												return String(value);
											}}
										/>
										<Bar
											dataKey="amount"
											name="Monto"
											fill="var(--chart-1)"
											radius={[0, 4, 4, 0]}
										/>
									</BarChart>
								</ResponsiveContainer>
							</div>
						</article>
					))}

					<ChartTable
						caption="Datos de distribución por categoría por moneda"
						columns={[
							{ key: "category", label: "Categoría" },
							{ key: "currency", label: "Moneda" },
							{ key: "amount", label: "Monto", align: "right" },
							{ key: "percentage", label: "Porcentaje", align: "right" },
							{ key: "count", label: "Transacciones", align: "right" },
						]}
						rows={query.data.byCurrency.flatMap((series) =>
							series.items.map((item) => ({
								id: `${series.currency}-${item.categoryId}`,
								cells: {
									category: item.categoryName,
									currency: series.currency,
									amount: <Money value={item.amount} />,
									percentage: formatPercent(item.percentage),
									count: item.transactionCount,
								},
							})),
						)}
					/>
				</>
			)}
		</Panel>
	);
}
