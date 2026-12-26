import { httpClient } from "@/src/services/http/client";

import type {
	AnalyticsOverviewQuery,
	AnalyticsOverviewView,
	AnalyticsPeriodQuery,
	AnomaliesReportView,
	CategoryDistributionQuery,
	CategoryDistributionSeriesView,
	ComparePeriodsQuery,
	MonthlyFlowSeriesView,
	NetWorthEvolutionQuery,
	NetWorthEvolutionSeriesView,
	PeriodComparisonView,
	SavingsProgressSeriesView,
	SpendingAnomaliesQuery,
} from "../utils/types";

/**
 * Servicios de analítica (S2): solo arman la petición y desempaquetan
 * `data.data`; los errores de axios se traducen en los hooks.
 */

export const ANALYTICS_ENDPOINT = "/api/v1/analytics";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

/** `GET /api/v1/analytics/overview`. */
export async function getAnalyticsOverview(
	params: AnalyticsOverviewQuery,
): Promise<AnalyticsOverviewView> {
	const { data } = await httpClient.get<ApiEnvelope<AnalyticsOverviewView>>(
		`${ANALYTICS_ENDPOINT}/overview`,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/analytics/series/monthly-flow`. */
export async function getMonthlyFlowSeries(
	params: AnalyticsPeriodQuery,
): Promise<MonthlyFlowSeriesView> {
	const { data } = await httpClient.get<ApiEnvelope<MonthlyFlowSeriesView>>(
		`${ANALYTICS_ENDPOINT}/series/monthly-flow`,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/analytics/series/category-distribution`. */
export async function getCategoryDistribution(
	params: CategoryDistributionQuery,
): Promise<CategoryDistributionSeriesView> {
	const { data } = await httpClient.get<
		ApiEnvelope<CategoryDistributionSeriesView>
	>(`${ANALYTICS_ENDPOINT}/series/category-distribution`, { params });

	return data.data;
}

/** `GET /api/v1/analytics/series/net-worth-evolution`. */
export async function getNetWorthEvolution(
	params: NetWorthEvolutionQuery,
): Promise<NetWorthEvolutionSeriesView> {
	const { data } = await httpClient.get<
		ApiEnvelope<NetWorthEvolutionSeriesView>
	>(`${ANALYTICS_ENDPOINT}/series/net-worth-evolution`, { params });

	return data.data;
}

/** `GET /api/v1/analytics/series/savings-progress`. */
export async function getSavingsProgress(
	params: AnalyticsPeriodQuery,
): Promise<SavingsProgressSeriesView> {
	const { data } = await httpClient.get<ApiEnvelope<SavingsProgressSeriesView>>(
		`${ANALYTICS_ENDPOINT}/series/savings-progress`,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/analytics/compare`. */
export async function comparePeriods(
	params: ComparePeriodsQuery,
): Promise<PeriodComparisonView> {
	const { data } = await httpClient.get<ApiEnvelope<PeriodComparisonView>>(
		`${ANALYTICS_ENDPOINT}/compare`,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/analytics/anomalies`. */
export async function getSpendingAnomalies(
	params: SpendingAnomaliesQuery,
): Promise<AnomaliesReportView> {
	const { data } = await httpClient.get<ApiEnvelope<AnomaliesReportView>>(
		`${ANALYTICS_ENDPOINT}/anomalies`,
		{ params },
	);

	return data.data;
}
