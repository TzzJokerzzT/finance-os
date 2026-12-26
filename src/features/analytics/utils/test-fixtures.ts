import type {
	AnalyticsOverviewView,
	AnomaliesReportView,
	CategoryDistributionSeriesView,
	MonthlyFlowSeriesView,
	NetWorthEvolutionSeriesView,
	NotificationListData,
	NotificationUnreadCount,
	NotificationView,
	PeriodComparisonView,
	ResolvedPeriodView,
	SavingsProgressSeriesView,
} from "./types";

export const PERIOD_FIXTURE: ResolvedPeriodView = {
	preset: "THIS_MONTH",
	timezone: "America/Bogota",
	from: "2026-11-01T05:00:00.000Z",
	to: "2026-12-01T04:59:59.999Z",
	fromLocalDate: "2026-11-01",
	toLocalDate: "2026-11-30",
	daysCount: 30,
};

export const NOTIFICATION_FIXTURE: NotificationView = {
	id: "11111111-1111-4111-8111-111111111111",
	workspaceId: "ws_1",
	userId: "user_1",
	type: "UNUSUAL_SPENDING",
	severity: "WARNING",
	referenceType: "transaction",
	referenceId: "tx_1",
	dedupeKey: "unusual:tx_1",
	title: "Gasto inusual en Alimentación",
	message: "El gasto de $450.000 supera el promedio histórico de la categoría.",
	metadata: {
		threshold: 300000,
		usagePercent: 150,
	},
	readAt: null,
	resolvedAt: null,
	createdAt: "2026-11-15T10:00:00.000Z",
	updatedAt: "2026-11-15T10:00:00.000Z",
};

export const SECOND_NOTIFICATION_FIXTURE: NotificationView = {
	...NOTIFICATION_FIXTURE,
	id: "22222222-2222-4222-8222-222222222222",
	type: "OVERDUE_DEBT",
	severity: "CRITICAL",
	title: "Cuota vencida",
	message: "La cuota del crédito de vehículo está vencida.",
	readAt: "2026-11-16T09:00:00.000Z",
};

export const NOTIFICATION_LIST_FIXTURE: NotificationListData = {
	items: [NOTIFICATION_FIXTURE, SECOND_NOTIFICATION_FIXTURE],
	total: 2,
	unreadCount: 1,
};

export const NOTIFICATION_UNREAD_COUNT_FIXTURE: NotificationUnreadCount = {
	unreadCount: 1,
	bySeverity: { INFO: 0, WARNING: 1, CRITICAL: 0 },
	byType: {
		BUDGET_THRESHOLD: 0,
		UPCOMING_INSTALLMENT: 0,
		OVERDUE_DEBT: 1,
		UNUSUAL_SPENDING: 0,
		PENDING_SYNC: 0,
	},
};

export const ANALYTICS_OVERVIEW_FIXTURE: AnalyticsOverviewView = {
	period: PERIOD_FIXTURE,
	baseCurrency: "COP",
	isEmpty: false,
	hasDataInPeriod: true,
	emptyState: null,
	kpisByCurrency: [
		{
			currency: "COP",
			netWorth: 48250000,
			totalAssets: 61000000,
			availableBalance: 4220000,
			totalLiabilities: 12750000,
			creditCardDebt: 1850000,
			activeDebtPrincipal: 10900000,
			totalDebt: 12750000,
			income: 12000000,
			expenses: 8500000,
			netFlow: 3500000,
			accumulatedSavings: 5000000,
		},
		{
			currency: "USD",
			netWorth: 2500,
			totalAssets: 3100,
			availableBalance: 400,
			totalLiabilities: 600,
			creditCardDebt: 100,
			activeDebtPrincipal: 500,
			totalDebt: 600,
			income: 800,
			expenses: 300,
			netFlow: 500,
			accumulatedSavings: 450,
		},
	],
	recentTransactions: [
		{
			id: "tx_1",
			type: "EXPENSE",
			accountId: "acc_1",
			accountName: "Cuenta principal",
			categoryId: "cat_1",
			categoryName: "Alimentación",
			amount: -450000,
			currency: "COP",
			occurredAt: "2026-11-15T10:00:00.000Z",
			description: "Mercado semanal",
		},
		{
			id: "tx_2",
			type: "INCOME",
			accountId: "acc_1",
			accountName: "Cuenta principal",
			categoryId: "cat_2",
			categoryName: "Salario",
			amount: 12000000,
			currency: "COP",
			occurredAt: "2026-11-01T12:00:00.000Z",
			description: "Salario noviembre",
		},
	],
	alerts: {
		unreadCount: 1,
		activeCount: 2,
		items: [NOTIFICATION_FIXTURE, SECOND_NOTIFICATION_FIXTURE],
	},
};

export const EMPTY_OVERVIEW_FIXTURE: AnalyticsOverviewView = {
	...ANALYTICS_OVERVIEW_FIXTURE,
	isEmpty: true,
	hasDataInPeriod: false,
	emptyState: {
		code: "NO_DATA_IN_PERIOD",
		message: "No hay movimientos registrados en el periodo seleccionado.",
	},
	kpisByCurrency: [],
	recentTransactions: [],
	alerts: { unreadCount: 0, activeCount: 0, items: [] },
};

export const MONTHLY_FLOW_FIXTURE: MonthlyFlowSeriesView = {
	period: PERIOD_FIXTURE,
	byCurrency: [
		{
			currency: "COP",
			points: [
				{
					month: "2026-09",
					income: 10000000,
					expenses: 7000000,
					netFlow: 3000000,
				},
				{
					month: "2026-10",
					income: 11000000,
					expenses: 8000000,
					netFlow: 3000000,
				},
				{
					month: "2026-11",
					income: 12000000,
					expenses: 8500000,
					netFlow: 3500000,
				},
			],
			totals: { income: 33000000, expenses: 23500000, netFlow: 9500000 },
		},
	],
};

export const CATEGORY_DISTRIBUTION_FIXTURE: CategoryDistributionSeriesView = {
	period: PERIOD_FIXTURE,
	type: "EXPENSE",
	byCurrency: [
		{
			currency: "COP",
			totalAmount: 8500000,
			items: [
				{
					categoryId: "cat_1",
					categoryName: "Alimentación",
					parentId: null,
					amount: 4000000,
					percentage: 47.06,
					transactionCount: 12,
				},
				{
					categoryId: "cat_2",
					categoryName: "Transporte",
					parentId: null,
					amount: 2500000,
					percentage: 29.41,
					transactionCount: 8,
				},
			],
		},
	],
};

export const NET_WORTH_EVOLUTION_FIXTURE: NetWorthEvolutionSeriesView = {
	period: PERIOD_FIXTURE,
	granularity: "DAY",
	byCurrency: [
		{
			currency: "COP",
			points: [
				{
					date: "2026-11-01",
					asOf: "2026-11-01T05:00:00.000Z",
					totalAssets: 60000000,
					totalLiabilities: 13000000,
					netWorth: 47000000,
				},
				{
					date: "2026-11-30",
					asOf: "2026-12-01T04:59:59.999Z",
					totalAssets: 61000000,
					totalLiabilities: 12750000,
					netWorth: 48250000,
				},
			],
		},
	],
};

export const SAVINGS_PROGRESS_FIXTURE: SavingsProgressSeriesView = {
	period: PERIOD_FIXTURE,
	byCurrency: [
		{
			currency: "COP",
			totalTarget: 10000000,
			totalAccumulated: 5000000,
			overallProgressPercent: 50,
			goals: [
				{
					id: "goal_1",
					name: "Viaje a Japón",
					targetAmount: 8000000,
					accumulatedAmount: 4000000,
					remainingAmount: 4000000,
					progressPercent: 50,
					targetDate: "2027-06-30",
					priority: "HIGH",
					status: "ACTIVE",
				},
				{
					id: "goal_2",
					name: "Fondo de emergencia",
					targetAmount: 2000000,
					accumulatedAmount: 1000000,
					remainingAmount: 1000000,
					progressPercent: 50,
					targetDate: null,
					priority: "MEDIUM",
					status: "ACTIVE",
				},
			],
			timeline: [
				{
					month: "2026-10",
					contributed: 500000,
					withdrawn: 0,
					net: 500000,
					cumulative: 4500000,
				},
				{
					month: "2026-11",
					contributed: 500000,
					withdrawn: 0,
					net: 500000,
					cumulative: 5000000,
				},
			],
		},
	],
};

export const COMPARISON_FIXTURE: PeriodComparisonView = {
	mode: "PREVIOUS_PERIOD",
	currentPeriod: PERIOD_FIXTURE,
	previousPeriod: {
		...PERIOD_FIXTURE,
		preset: "CUSTOM",
		fromLocalDate: "2026-10-02",
		toLocalDate: "2026-10-31",
	},
	byCurrency: [
		{
			currency: "COP",
			income: {
				current: 12000000,
				previous: 11000000,
				absoluteDelta: 1000000,
				percentageDelta: 9.09,
				direction: "UP",
			},
			expenses: {
				current: 8500000,
				previous: 8000000,
				absoluteDelta: 500000,
				percentageDelta: 6.25,
				direction: "UP",
			},
			netFlow: {
				current: 3500000,
				previous: 3000000,
				absoluteDelta: 500000,
				percentageDelta: 16.67,
				direction: "UP",
			},
			netWorthEnd: {
				current: 48250000,
				previous: 47000000,
				absoluteDelta: 1250000,
				percentageDelta: 2.66,
				direction: "UP",
			},
		},
		{
			currency: "USD",
			income: {
				current: 800,
				previous: 800,
				absoluteDelta: 0,
				percentageDelta: 0,
				direction: "FLAT",
			},
			expenses: {
				current: 300,
				previous: 250,
				absoluteDelta: 50,
				percentageDelta: 20,
				direction: "UP",
			},
			netFlow: {
				current: 500,
				previous: 550,
				absoluteDelta: -50,
				percentageDelta: -9.09,
				direction: "DOWN",
			},
			netWorthEnd: {
				current: 2500,
				previous: 2450,
				absoluteDelta: 50,
				percentageDelta: 2.04,
				direction: "UP",
			},
		},
	],
	byCategory: [
		{
			categoryId: "cat_1",
			categoryName: "Alimentación",
			currency: "COP",
			delta: {
				current: 4000000,
				previous: 3500000,
				absoluteDelta: 500000,
				percentageDelta: 14.29,
				direction: "UP",
			},
		},
	],
};

export const ANOMALIES_FIXTURE: AnomaliesReportView = {
	period: PERIOD_FIXTURE,
	config: {
		stdDevMultiplier: 2,
		minSampleSize: 3,
		minRatioToMean: 1.5,
		baselineDays: 90,
	},
	pagination: { total: 1, limit: 20, offset: 0, hasMore: false },
	categoryStats: [
		{
			categoryId: "cat_1",
			categoryName: "Alimentación",
			currency: "COP",
			sampleSize: 12,
			totalAmount: 4000000,
			mean: 333333.33,
			median: 300000,
			stdDev: 90000,
			minAmount: 150000,
			maxAmount: 600000,
		},
	],
	trends: [
		{
			categoryId: "cat_1",
			categoryName: "Alimentación",
			currency: "COP",
			currentPeriodTotal: 4000000,
			baselinePeriodAverage: 3500000,
			changeAmount: 500000,
			changePercent: 14.29,
			direction: "INCREASING",
		},
	],
	anomalies: [
		{
			transactionId: "tx_1",
			categoryId: "cat_1",
			categoryName: "Alimentación",
			accountId: "acc_1",
			currency: "COP",
			amount: 900000,
			occurredAt: "2026-11-15T10:00:00.000Z",
			description: "Mercado semanal",
			severity: "CRITICAL",
			explanation: {
				sampleSize: 12,
				mean: 333333.33,
				median: 300000,
				stdDev: 90000,
				thresholdAmount: 513333,
				stdDevMultiplier: 2,
				minRatioToMean: 1.5,
				deviationAmount: 566666.67,
				deviationMultiple: 2.7,
				zScore: 6.3,
				summary:
					'Gasto 2.7x por encima del promedio histórico de "Alimentación" (umbral 513333, media 333333.33, muestra 12).',
			},
		},
	],
};
