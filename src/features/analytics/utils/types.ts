import type { PeriodPreset } from "../period/period-types";

/** Periodo resuelto tal como lo devuelve el backend (S1, S2). */
export interface ResolvedPeriodView {
	preset: PeriodPreset;
	timezone: string;
	from: string;
	to: string;
	fromLocalDate: string;
	toLocalDate: string;
	daysCount: number;
}

export interface AnalyticsPeriodQuery {
	preset: PeriodPreset;
	from?: string;
	to?: string;
}

export interface AnalyticsSeriesQuery extends AnalyticsPeriodQuery {
	currency?: string;
}

export interface AnalyticsOverviewQuery extends AnalyticsSeriesQuery {
	recentLimit?: number;
	alertsLimit?: number;
}

export type CategoryDistributionType = "EXPENSE" | "INCOME";

export interface CategoryDistributionQuery extends AnalyticsSeriesQuery {
	type?: CategoryDistributionType;
}

export type NetWorthGranularity = "AUTO" | "DAY" | "WEEK" | "MONTH";
export type NetWorthEffectiveGranularity = "DAY" | "WEEK" | "MONTH";

export interface NetWorthEvolutionQuery extends AnalyticsSeriesQuery {
	granularity?: NetWorthGranularity;
}

export type ComparisonMode =
	| "PREVIOUS_PERIOD"
	| "MONTH_OVER_MONTH"
	| "YEAR_OVER_YEAR";

export type DeltaDirection = "UP" | "DOWN" | "FLAT";

export interface ComparePeriodsQuery extends AnalyticsSeriesQuery {
	mode?: ComparisonMode;
}

export interface SpendingAnomaliesQuery extends AnalyticsSeriesQuery {
	categoryId?: string;
	stdDevMultiplier?: number;
	minSampleSize?: number;
	minRatioToMean?: number;
	baselineDays?: number;
	limit?: number;
	offset?: number;
}

export interface EmptyStateView {
	code: "NO_FINANCIAL_DATA" | "NO_DATA_IN_PERIOD";
	message: string;
}

export interface CurrencyKpiView {
	currency: string;
	netWorth: number;
	totalAssets: number;
	availableBalance: number;
	totalLiabilities: number;
	creditCardDebt: number;
	activeDebtPrincipal: number;
	totalDebt: number;
	income: number;
	expenses: number;
	netFlow: number;
	accumulatedSavings: number;
}

export interface RecentTransactionView {
	id: string;
	type: string;
	accountId: string;
	accountName: string;
	categoryId: string | null;
	categoryName: string | null;
	amount: number;
	currency: string;
	occurredAt: string;
	description: string;
}

export interface NotificationView {
	id: string;
	workspaceId: string;
	userId: string | null;
	type: NotificationType;
	severity: NotificationSeverity;
	referenceType: string | null;
	referenceId: string | null;
	dedupeKey: string;
	title: string;
	message: string;
	metadata: Record<string, unknown> | null;
	readAt: string | null;
	resolvedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface AnalyticsAlertsSummaryView {
	unreadCount: number;
	activeCount: number;
	items: NotificationView[];
}

export interface AnalyticsOverviewView {
	period: ResolvedPeriodView;
	baseCurrency: string;
	isEmpty: boolean;
	hasDataInPeriod: boolean;
	emptyState: EmptyStateView | null;
	kpisByCurrency: CurrencyKpiView[];
	recentTransactions: RecentTransactionView[];
	alerts: AnalyticsAlertsSummaryView;
}

export interface MonthlyFlowPointView {
	month: string;
	income: number;
	expenses: number;
	netFlow: number;
}

export interface MonthlyFlowCurrencySeriesView {
	currency: string;
	points: MonthlyFlowPointView[];
	totals: {
		income: number;
		expenses: number;
		netFlow: number;
	};
}

export interface MonthlyFlowSeriesView {
	period: ResolvedPeriodView;
	byCurrency: MonthlyFlowCurrencySeriesView[];
}

export interface CategoryDistributionItemView {
	categoryId: string;
	categoryName: string;
	parentId: string | null;
	amount: number;
	percentage: number;
	transactionCount: number;
}

export interface CategoryDistributionCurrencyView {
	currency: string;
	totalAmount: number;
	items: CategoryDistributionItemView[];
}

export interface CategoryDistributionSeriesView {
	period: ResolvedPeriodView;
	type: CategoryDistributionType;
	byCurrency: CategoryDistributionCurrencyView[];
}

export interface NetWorthEvolutionPointView {
	date: string;
	asOf: string;
	totalAssets: number;
	totalLiabilities: number;
	netWorth: number;
}

export interface NetWorthEvolutionCurrencyView {
	currency: string;
	points: NetWorthEvolutionPointView[];
}

export interface NetWorthEvolutionSeriesView {
	period: ResolvedPeriodView;
	granularity: NetWorthEffectiveGranularity;
	byCurrency: NetWorthEvolutionCurrencyView[];
}

export interface SavingsGoalProgressItemView {
	id: string;
	name: string;
	targetAmount: number;
	accumulatedAmount: number;
	remainingAmount: number;
	progressPercent: number;
	targetDate: string | null;
	priority: "LOW" | "MEDIUM" | "HIGH";
	status: "ACTIVE" | "COMPLETED" | "PAUSED" | "CANCELLED";
}

export interface SavingsTimelinePointView {
	month: string;
	contributed: number;
	withdrawn: number;
	net: number;
	cumulative: number;
}

export interface SavingsProgressCurrencyView {
	currency: string;
	totalTarget: number;
	totalAccumulated: number;
	overallProgressPercent: number;
	goals: SavingsGoalProgressItemView[];
	timeline: SavingsTimelinePointView[];
}

export interface SavingsProgressSeriesView {
	period: ResolvedPeriodView;
	byCurrency: SavingsProgressCurrencyView[];
}

export interface MetricDeltaView {
	current: number;
	previous: number;
	absoluteDelta: number;
	percentageDelta: number | null;
	direction: DeltaDirection;
}

export interface CurrencyFlowComparisonView {
	currency: string;
	income: MetricDeltaView;
	expenses: MetricDeltaView;
	netFlow: MetricDeltaView;
	netWorthEnd: MetricDeltaView;
}

export interface CategorySpendComparisonView {
	categoryId: string;
	categoryName: string;
	currency: string;
	delta: MetricDeltaView;
}

export interface PeriodComparisonView {
	mode: ComparisonMode;
	currentPeriod: ResolvedPeriodView;
	previousPeriod: ResolvedPeriodView;
	byCurrency: CurrencyFlowComparisonView[];
	byCategory: CategorySpendComparisonView[];
}

export type TrendDirection = "INCREASING" | "DECREASING" | "STABLE" | "NEW";

export interface CategoryStatsView {
	categoryId: string;
	categoryName: string;
	currency: string;
	sampleSize: number;
	totalAmount: number;
	mean: number;
	median: number;
	stdDev: number;
	minAmount: number;
	maxAmount: number;
}

export interface CategoryTrendView {
	categoryId: string;
	categoryName: string;
	currency: string;
	currentPeriodTotal: number;
	baselinePeriodAverage: number;
	changeAmount: number;
	changePercent: number | null;
	direction: TrendDirection;
}

export interface AnomalyExplanationView {
	sampleSize: number;
	mean: number;
	median: number;
	stdDev: number;
	thresholdAmount: number;
	stdDevMultiplier: number;
	minRatioToMean: number;
	deviationAmount: number;
	deviationMultiple: number;
	zScore: number | null;
	summary: string;
}

export interface SpendingAnomalyView {
	transactionId: string;
	categoryId: string;
	categoryName: string;
	accountId: string;
	currency: string;
	amount: number;
	occurredAt: string;
	description: string;
	severity: "WARNING" | "CRITICAL";
	explanation: AnomalyExplanationView;
}

export interface AnomaliesReportView {
	period: ResolvedPeriodView;
	config: {
		stdDevMultiplier: number;
		minSampleSize: number;
		minRatioToMean: number;
		baselineDays: number;
	};
	pagination: {
		total: number;
		limit: number;
		offset: number;
		hasMore: boolean;
	};
	categoryStats: CategoryStatsView[];
	trends: CategoryTrendView[];
	anomalies: SpendingAnomalyView[];
}

export type NotificationSeverity = "INFO" | "WARNING" | "CRITICAL";

export type NotificationType =
	| "BUDGET_THRESHOLD"
	| "UPCOMING_INSTALLMENT"
	| "OVERDUE_DEBT"
	| "UNUSUAL_SPENDING"
	| "PENDING_SYNC";

export interface NotificationListParams {
	unreadOnly?: boolean;
	severity?: NotificationSeverity;
	type?: NotificationType;
	includeResolved?: boolean;
	limit?: number;
	offset?: number;
}

export interface NotificationListData {
	items: NotificationView[];
	total: number;
	unreadCount: number;
}

export interface NotificationUnreadCount {
	unreadCount: number;
	bySeverity: Record<NotificationSeverity, number>;
	byType: Record<NotificationType, number>;
}

export interface MarkAllNotificationsReadPayload {
	type?: NotificationType;
	severity?: NotificationSeverity;
}

export interface MarkAllNotificationsReadData {
	markedCount: number;
}

export interface AnalyticsApiError {
	fieldErrors: Record<string, string>;
	message?: string;
}

export type NotificationApiError = AnalyticsApiError;
