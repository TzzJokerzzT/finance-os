"use client";

import { CategoryDistributionSection } from "@/src/features/analytics/components/category-distribution-section";
import { MonthlyFlowSection } from "@/src/features/analytics/components/monthly-flow-section";
import { NetWorthEvolutionSection } from "@/src/features/analytics/components/net-worth-evolution-section";
import { PeriodComparisonSection } from "@/src/features/analytics/components/period-comparison-section";
import { SavingsProgressSection } from "@/src/features/analytics/components/savings-progress-section";
import { SpendingAnomaliesSection } from "@/src/features/analytics/components/spending-anomalies-section";
import { usePeriod } from "@/src/features/analytics/period/period-context";

/**
 * Vista `/dashboard/analitica` (S4): seis visualizaciones Recharts con
 * descripción textual, alternativa tabular y estados por sección, todas
 * derivadas del periodo global.
 */
export default function AnalyticsView() {
	const { selection } = usePeriod();

	return (
		<section className="flex flex-col gap-s-5">
			<header>
				<h2 className="text-page text-text-1">Analítica</h2>
				<p className="mt-1.5 text-body text-text-2">
					Visualizaciones del periodo seleccionado con datos agregados por el
					servidor.
				</p>
			</header>

			<MonthlyFlowSection selection={selection} />
			<CategoryDistributionSection selection={selection} />
			<NetWorthEvolutionSection selection={selection} />
			<SavingsProgressSection selection={selection} />
			<PeriodComparisonSection selection={selection} />
			<SpendingAnomaliesSection selection={selection} />
		</section>
	);
}
