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

import {
	Button,
	formatCop,
	Money,
	Panel,
	TextField,
} from "@/src/components/ui";

import { useSpendingAnomalies } from "../hooks/use-analytics";
import type { PeriodSelection } from "../period/period-types";
import {
	DEFAULT_ANOMALY_CONFIG,
	TREND_DIRECTION_LABELS,
} from "../utils/constants";
import { formatSignedPercent } from "../utils/format";
import type { SpendingAnomalyView } from "../utils/types";
import {
	AnalyticsEmpty,
	AnalyticsError,
	AnalyticsLoading,
} from "./analytics-states";
import { ChartTable } from "./chart-table";

const SEVERITY_LABELS: Record<SpendingAnomalyView["severity"], string> = {
	WARNING: "Advertencia",
	CRITICAL: "Crítica",
};

interface AnomalyConfig {
	stdDevMultiplier: number;
	minSampleSize: number;
	minRatioToMean: number;
	baselineDays: number;
}

interface AnomalyDraft {
	stdDevMultiplier: string;
	minSampleSize: string;
	minRatioToMean: string;
	baselineDays: string;
}

const INITIAL_DRAFT: AnomalyDraft = {
	stdDevMultiplier: String(DEFAULT_ANOMALY_CONFIG.stdDevMultiplier),
	minSampleSize: String(DEFAULT_ANOMALY_CONFIG.minSampleSize),
	minRatioToMean: String(DEFAULT_ANOMALY_CONFIG.minRatioToMean),
	baselineDays: String(DEFAULT_ANOMALY_CONFIG.baselineDays),
};

/** Gastos inusuales explicables y tendencias con configuración visible (S4). */
export function SpendingAnomaliesSection({
	selection,
}: {
	selection: PeriodSelection;
}) {
	const [draft, setDraft] = useState<AnomalyDraft>(INITIAL_DRAFT);
	const [config, setConfig] = useState<AnomalyConfig>({
		...DEFAULT_ANOMALY_CONFIG,
	});
	const [configError, setConfigError] = useState<string | null>(null);
	const query = useSpendingAnomalies(selection, config);

	const handleApply = () => {
		const next: AnomalyConfig = {
			stdDevMultiplier: Number(draft.stdDevMultiplier),
			minSampleSize: Number(draft.minSampleSize),
			minRatioToMean: Number(draft.minRatioToMean),
			baselineDays: Number(draft.baselineDays),
		};

		if (
			!Number.isFinite(next.stdDevMultiplier) ||
			next.stdDevMultiplier <= 0 ||
			!Number.isFinite(next.minSampleSize) ||
			next.minSampleSize <= 0 ||
			!Number.isFinite(next.minRatioToMean) ||
			next.minRatioToMean <= 0 ||
			!Number.isFinite(next.baselineDays) ||
			next.baselineDays <= 0
		) {
			setConfigError(
				"Ingresa valores numéricos positivos para la configuración.",
			);
			return;
		}

		setConfigError(null);
		setConfig(next);
	};

	const anomaliesByCurrency = new Map<string, SpendingAnomalyView[]>();
	if (query.data) {
		for (const anomaly of query.data.anomalies) {
			const list = anomaliesByCurrency.get(anomaly.currency) ?? [];
			list.push(anomaly);
			anomaliesByCurrency.set(anomaly.currency, list);
		}
	}

	const isEmpty =
		!query.data ||
		(query.data.anomalies.length === 0 &&
			query.data.trends.length === 0 &&
			query.data.categoryStats.length === 0);

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<header>
				<h2 className="text-card text-text-1">Gastos inusuales y tendencias</h2>
				<p className="mt-1.5 text-body text-text-2">
					Detección explicable de gastos atípicos por categoría y moneda: cada
					alerta muestra la media, el umbral y la desviación que la sustentan.
				</p>
			</header>

			<div className="grid gap-s-3 sm:grid-cols-2 lg:grid-cols-4">
				<TextField
					label="Desviaciones estándar"
					name="stdDevMultiplier"
					inputMode="decimal"
					value={draft.stdDevMultiplier}
					onChange={(value) =>
						setDraft((current) => ({ ...current, stdDevMultiplier: value }))
					}
				/>
				<TextField
					label="Muestra mínima"
					name="minSampleSize"
					inputMode="numeric"
					value={draft.minSampleSize}
					onChange={(value) =>
						setDraft((current) => ({ ...current, minSampleSize: value }))
					}
				/>
				<TextField
					label="Relación mínima vs media"
					name="minRatioToMean"
					inputMode="decimal"
					value={draft.minRatioToMean}
					onChange={(value) =>
						setDraft((current) => ({ ...current, minRatioToMean: value }))
					}
				/>
				<TextField
					label="Días de referencia"
					name="baselineDays"
					inputMode="numeric"
					value={draft.baselineDays}
					onChange={(value) =>
						setDraft((current) => ({ ...current, baselineDays: value }))
					}
				/>
			</div>
			<div className="flex flex-wrap items-center gap-s-3">
				<Button
					type="button"
					tone="secondary"
					onClick={handleApply}
					isDisabled={query.isFetching}
				>
					Aplicar configuración
				</Button>
				{configError ? (
					<p role="alert" className="text-small text-danger">
						{configError}
					</p>
				) : null}
			</div>

			{query.isPending ? (
				<AnalyticsLoading message="Cargando gastos inusuales…" />
			) : query.isError ? (
				<AnalyticsError
					message={
						query.error?.message ?? "No pudimos cargar los gastos inusuales."
					}
					onRetry={() => void query.refetch()}
				/>
			) : isEmpty || !query.data ? (
				<AnalyticsEmpty message="No se detectaron gastos inusuales ni tendencias en el periodo seleccionado." />
			) : (
				<>
					<p className="text-micro text-text-3">
						{`Configuración aplicada: ${query.data.config.stdDevMultiplier} desviaciones · muestra mínima ${query.data.config.minSampleSize} · relación mínima ${query.data.config.minRatioToMean} · ${query.data.config.baselineDays} días de referencia`}
					</p>

					{Array.from(anomaliesByCurrency.entries()).map(
						([currency, anomalies]) => (
							<article key={currency} className="flex flex-col gap-s-3">
								<h3 className="text-small text-text-1">
									{`Moneda ${currency}`}
								</h3>
								<div
									role="img"
									aria-label={`Gráfica de gastos inusuales de ${currency}`}
									className="h-[260px] w-full"
								>
									<ResponsiveContainer width="100%" height={260}>
										<BarChart
											data={anomalies.map((anomaly) => ({
												name: anomaly.categoryName,
												amount: anomaly.amount,
												threshold: anomaly.explanation.thresholdAmount,
											}))}
										>
											<CartesianGrid stroke="var(--grid)" vertical={false} />
											<XAxis
												dataKey="name"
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
												dataKey="amount"
												name="Monto"
												fill="var(--chart-1)"
											/>
											<Bar
												dataKey="threshold"
												name="Umbral"
												fill="var(--chart-4)"
											/>
										</BarChart>
									</ResponsiveContainer>
								</div>
							</article>
						),
					)}

					<ChartTable
						caption="Datos de gastos inusuales detectados"
						columns={[
							{ key: "category", label: "Categoría" },
							{ key: "currency", label: "Moneda" },
							{ key: "description", label: "Descripción" },
							{ key: "amount", label: "Monto", align: "right" },
							{ key: "threshold", label: "Umbral", align: "right" },
							{ key: "mean", label: "Media", align: "right" },
							{ key: "stdDev", label: "Desviación estándar", align: "right" },
							{ key: "severity", label: "Severidad" },
							{ key: "explanation", label: "Explicación" },
						]}
						rows={query.data.anomalies.map((anomaly) => ({
							id: anomaly.transactionId,
							cells: {
								category: anomaly.categoryName,
								currency: anomaly.currency,
								description: anomaly.description,
								amount: <Money value={anomaly.amount} />,
								threshold: (
									<Money value={anomaly.explanation.thresholdAmount} />
								),
								mean: <Money value={anomaly.explanation.mean} />,
								stdDev: <Money value={anomaly.explanation.stdDev} />,
								severity: SEVERITY_LABELS[anomaly.severity] ?? anomaly.severity,
								explanation: anomaly.explanation.summary,
							},
						}))}
					/>

					<ChartTable
						caption="Tendencias por categoría"
						columns={[
							{ key: "category", label: "Categoría" },
							{ key: "currency", label: "Moneda" },
							{ key: "current", label: "Periodo actual", align: "right" },
							{ key: "baseline", label: "Promedio base", align: "right" },
							{ key: "change", label: "Cambio", align: "right" },
							{ key: "changePercent", label: "Cambio %", align: "right" },
							{ key: "direction", label: "Dirección" },
						]}
						rows={query.data.trends.map((trend) => ({
							id: `${trend.currency}-${trend.categoryId}`,
							cells: {
								category: trend.categoryName,
								currency: trend.currency,
								current: <Money value={trend.currentPeriodTotal} />,
								baseline: <Money value={trend.baselinePeriodAverage} />,
								change: <Money value={trend.changeAmount} showSign />,
								changePercent: formatSignedPercent(trend.changePercent),
								direction:
									TREND_DIRECTION_LABELS[trend.direction] ?? trend.direction,
							},
						}))}
					/>
				</>
			)}
		</Panel>
	);
}
