"use client";

import { useQuery } from "@tanstack/react-query";

import { toAnalyticsQuery } from "../period/period-params";
import type { PeriodSelection } from "../period/period-types";
import {
	comparePeriods,
	getAnalyticsOverview,
	getCategoryDistribution,
	getMonthlyFlowSeries,
	getNetWorthEvolution,
	getSavingsProgress,
	getSpendingAnomalies,
} from "../services/analytics-service";
import { toAnalyticsApiError } from "../utils/analytics-api-errors";
import type {
	AnalyticsApiError,
	AnalyticsOverviewQuery,
	AnalyticsOverviewView,
	AnalyticsPeriodQuery,
	AnomaliesReportView,
	CategoryDistributionQuery,
	CategoryDistributionSeriesView,
	ComparePeriodsQuery,
	ComparisonMode,
	MonthlyFlowSeriesView,
	NetWorthEvolutionQuery,
	NetWorthEvolutionSeriesView,
	NetWorthGranularity,
	PeriodComparisonView,
	SavingsProgressSeriesView,
	SpendingAnomaliesQuery,
} from "../utils/types";

/** Prefijo de caché de analítica; las mutaciones de alertas lo invalidan. */
export const ANALYTICS_QUERY_KEY = ["analytics"] as const;

export interface AnalyticsCurrencyOptions {
	currency?: string;
}

export type AnalyticsOverviewOptions = Omit<
	AnalyticsOverviewQuery,
	"preset" | "from" | "to"
>;

export interface CategoryDistributionOptions extends AnalyticsCurrencyOptions {
	type?: CategoryDistributionQuery["type"];
}

export interface NetWorthEvolutionOptions extends AnalyticsCurrencyOptions {
	granularity?: NetWorthGranularity;
}

export interface ComparePeriodsOptions extends AnalyticsCurrencyOptions {
	mode?: ComparisonMode;
}

export type SpendingAnomaliesOptions = Omit<
	SpendingAnomaliesQuery,
	"preset" | "from" | "to"
>;

function periodParams(selection: PeriodSelection): AnalyticsPeriodQuery {
	return toAnalyticsQuery(selection);
}

export function analyticsQueryKey(section: string, params: object) {
	return [...ANALYTICS_QUERY_KEY, section, params] as const;
}

/** Resumen del dashboard (`GET /analytics/overview`). */
export function useAnalyticsOverview(
	selection: PeriodSelection,
	options: AnalyticsOverviewOptions = {},
) {
	const params: AnalyticsOverviewQuery = {
		...periodParams(selection),
		...options,
	};

	return useQuery<AnalyticsOverviewView, AnalyticsApiError>({
		queryKey: analyticsQueryKey("overview", params),
		queryFn: async () => {
			try {
				return await getAnalyticsOverview(params);
			} catch (error) {
				throw toAnalyticsApiError(error);
			}
		},
		retry: false,
	});
}

/** Serie mensual de ingresos, gastos y flujo. */
export function useMonthlyFlowSeries(
	selection: PeriodSelection,
	options: AnalyticsCurrencyOptions = {},
) {
	const params: AnalyticsPeriodQuery = {
		...periodParams(selection),
		...options,
	};

	return useQuery<MonthlyFlowSeriesView, AnalyticsApiError>({
		queryKey: analyticsQueryKey("monthly-flow", params),
		queryFn: async () => {
			try {
				return await getMonthlyFlowSeries(params);
			} catch (error) {
				throw toAnalyticsApiError(error);
			}
		},
		retry: false,
	});
}

/** Distribución por categoría con tipo Gasto o Ingreso. */
export function useCategoryDistribution(
	selection: PeriodSelection,
	options: CategoryDistributionOptions = {},
) {
	const params: CategoryDistributionQuery = {
		...periodParams(selection),
		type: options.type ?? "EXPENSE",
		currency: options.currency,
	};

	return useQuery<CategoryDistributionSeriesView, AnalyticsApiError>({
		queryKey: analyticsQueryKey("category-distribution", params),
		queryFn: async () => {
			try {
				return await getCategoryDistribution(params);
			} catch (error) {
				throw toAnalyticsApiError(error);
			}
		},
		retry: false,
	});
}

/** Evolución del patrimonio con granularidad configurable. */
export function useNetWorthEvolution(
	selection: PeriodSelection,
	options: NetWorthEvolutionOptions = {},
) {
	const params: NetWorthEvolutionQuery = {
		...periodParams(selection),
		granularity: options.granularity ?? "AUTO",
		currency: options.currency,
	};

	return useQuery<NetWorthEvolutionSeriesView, AnalyticsApiError>({
		queryKey: analyticsQueryKey("net-worth-evolution", params),
		queryFn: async () => {
			try {
				return await getNetWorthEvolution(params);
			} catch (error) {
				throw toAnalyticsApiError(error);
			}
		},
		retry: false,
	});
}

/** Progreso de metas de ahorro y su línea de tiempo. */
export function useSavingsProgress(
	selection: PeriodSelection,
	options: AnalyticsCurrencyOptions = {},
) {
	const params: AnalyticsPeriodQuery = {
		...periodParams(selection),
		...options,
	};

	return useQuery<SavingsProgressSeriesView, AnalyticsApiError>({
		queryKey: analyticsQueryKey("savings-progress", params),
		queryFn: async () => {
			try {
				return await getSavingsProgress(params);
			} catch (error) {
				throw toAnalyticsApiError(error);
			}
		},
		retry: false,
	});
}

/** Comparación contra el periodo anterior, mes o año. */
export function useComparePeriods(
	selection: PeriodSelection,
	options: ComparePeriodsOptions = {},
) {
	const params: ComparePeriodsQuery = {
		...periodParams(selection),
		mode: options.mode ?? "PREVIOUS_PERIOD",
		currency: options.currency,
	};

	return useQuery<PeriodComparisonView, AnalyticsApiError>({
		queryKey: analyticsQueryKey("compare", params),
		queryFn: async () => {
			try {
				return await comparePeriods(params);
			} catch (error) {
				throw toAnalyticsApiError(error);
			}
		},
		retry: false,
	});
}

/** Gasto inusual y tendencias con configuración explicable. */
export function useSpendingAnomalies(
	selection: PeriodSelection,
	options: SpendingAnomaliesOptions = {},
) {
	const params: SpendingAnomaliesQuery = {
		...periodParams(selection),
		...options,
	};

	return useQuery<AnomaliesReportView, AnalyticsApiError>({
		queryKey: analyticsQueryKey("anomalies", params),
		queryFn: async () => {
			try {
				return await getSpendingAnomalies(params);
			} catch (error) {
				throw toAnalyticsApiError(error);
			}
		},
		retry: false,
	});
}
