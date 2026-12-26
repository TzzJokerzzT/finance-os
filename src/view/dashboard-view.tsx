"use client";

import {
	AnalyticsEmpty,
	AnalyticsError,
	AnalyticsLoading,
} from "@/src/features/analytics/components/analytics-states";
import { KpiGrid } from "@/src/features/analytics/components/kpi-grid";
import { NotificationsCenter } from "@/src/features/analytics/components/notifications-center";
import { RecentTransactionsList } from "@/src/features/analytics/components/recent-transactions-list";
import { useAnalyticsOverview } from "@/src/features/analytics/hooks/use-analytics";
import { usePeriod } from "@/src/features/analytics/period/period-context";

/**
 * Dashboard `/dashboard` (S3, S5): KPIs por moneda y transacciones recientes
 * desde el overview, centro de alertas y estados de carga, error y vacío.
 */
export default function DashboardView() {
	const { selection } = usePeriod();
	const overview = useAnalyticsOverview(selection);
	const data = overview.data;

	return (
		<section className="flex flex-col gap-s-5">
			<header>
				<h2 className="text-page text-text-1">Panel financiero</h2>
				<p className="mt-1.5 text-body text-text-2">
					Resumen de tus finanzas para el periodo seleccionado.
				</p>
			</header>

			{overview.isPending ? (
				<AnalyticsLoading message="Cargando panel financiero…" />
			) : overview.isError ? (
				<AnalyticsError
					message={
						overview.error?.message ?? "No pudimos cargar el panel financiero."
					}
					onRetry={() => void overview.refetch()}
				/>
			) : data?.isEmpty ? (
				<AnalyticsEmpty
					message={
						data.emptyState?.message ??
						"No hay datos financieros para el periodo seleccionado."
					}
				/>
			) : data ? (
				<>
					<KpiGrid kpis={data.kpisByCurrency} />
					<RecentTransactionsList transactions={data.recentTransactions} />
				</>
			) : null}

			<NotificationsCenter limit={10} />
		</section>
	);
}
