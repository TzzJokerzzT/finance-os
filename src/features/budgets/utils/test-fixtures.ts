import type {
	BudgetListData,
	BudgetProgressListData,
	BudgetProgressView,
	BudgetRolloverView,
	BudgetView,
	ClosedBudgetPeriodResponse,
	NotificationEvaluateData,
	NotificationListData,
	NotificationUnreadCount,
	NotificationView,
} from "./types";

export const BUDGET_FIXTURE: BudgetView = {
	id: "bud_1",
	workspaceId: "ws_1",
	categoryId: "cat_1",
	name: "Alimentación",
	periodType: "MONTHLY",
	startDate: "2026-11-01T00:00:00.000Z",
	endDate: "2026-11-30T23:59:59.999Z",
	limitAmount: 1500000,
	rolloverAmount: 0,
	effectiveLimit: 1500000,
	currency: "COP",
	rolloverEnabled: false,
	allowNegativeRollover: false,
	alertThresholds: [70, 90, 100],
	status: "ACTIVE",
	closedAt: null,
	parentBudgetId: null,
	createdAt: "2026-11-01T00:00:00.000Z",
	updatedAt: "2026-11-01T00:00:00.000Z",
};

export const BUDGET_LIST_FIXTURE: BudgetListData = {
	items: [BUDGET_FIXTURE],
};

export const BUDGET_PROGRESS_FIXTURE: BudgetProgressView = {
	...BUDGET_FIXTURE,
	spentAmount: 750000,
	remainingAmount: 750000,
	usagePercent: 50,
	projectedSpent: 900000,
	healthStatus: "ON_TRACK",
	triggeredThresholds: [],
};

export const BUDGET_PROGRESS_LIST_FIXTURE: BudgetProgressListData = {
	items: [BUDGET_PROGRESS_FIXTURE],
};

export const BUDGET_ROLLOVER_FIXTURE: BudgetRolloverView = {
	id: "roll_1",
	sourceBudgetId: "bud_1",
	targetBudgetId: "bud_2",
	periodStart: "2026-11-01T00:00:00.000Z",
	periodEnd: "2026-11-30T23:59:59.999Z",
	baseLimit: 1500000,
	spentAmount: 750000,
	carriedAmount: 750000,
	closedAt: "2026-12-01T00:00:00.000Z",
};

export const CLOSED_BUDGET_PERIOD_FIXTURE: ClosedBudgetPeriodResponse = {
	closedBudget: {
		...BUDGET_FIXTURE,
		status: "ARCHIVED",
		closedAt: "2026-12-01T00:00:00.000Z",
	},
	rollover: BUDGET_ROLLOVER_FIXTURE,
	nextBudget: {
		...BUDGET_FIXTURE,
		id: "bud_2",
		rolloverAmount: 750000,
		effectiveLimit: 2250000,
	},
	alreadyClosed: false,
};

export const NOTIFICATION_FIXTURE: NotificationView = {
	id: "notif_1",
	workspaceId: "ws_1",
	userId: "user_1",
	type: "BUDGET_THRESHOLD",
	severity: "WARNING",
	referenceType: "budget",
	referenceId: "bud_1",
	dedupeKey: "budget:bud_1:70",
	title: "Alcanzaste el 70 % de tu presupuesto",
	message: "Alimentación superó el 70 % del monto asignado.",
	metadata: {
		budgetId: "bud_1",
		categoryId: "cat_1",
		threshold: 70,
		usagePercent: 75,
		spentAmount: 1125000,
		effectiveLimit: 1500000,
	},
	readAt: null,
	resolvedAt: null,
	createdAt: "2026-11-15T10:00:00.000Z",
	updatedAt: "2026-11-15T10:00:00.000Z",
};

export const NOTIFICATION_LIST_FIXTURE: NotificationListData = {
	items: [NOTIFICATION_FIXTURE],
	total: 1,
	unreadCount: 1,
};

export const NOTIFICATION_UNREAD_COUNT_FIXTURE: NotificationUnreadCount = {
	unreadCount: 1,
	bySeverity: { INFO: 0, WARNING: 1, CRITICAL: 0 },
	byType: {
		BUDGET_THRESHOLD: 1,
		UPCOMING_INSTALLMENT: 0,
		OVERDUE_DEBT: 0,
		UNUSUAL_SPENDING: 0,
		PENDING_SYNC: 0,
	},
};

export const NOTIFICATION_EVALUATE_FIXTURE: NotificationEvaluateData = {
	evaluatedAt: "2026-11-15T10:00:00.000Z",
	createdCount: 1,
	reactivatedCount: 0,
	activeCount: 1,
	resolvedCount: 0,
	items: [NOTIFICATION_FIXTURE],
};
