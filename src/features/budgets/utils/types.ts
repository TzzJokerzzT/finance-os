/** Contrato de presupuestos y notificaciones (S10). */

export type BudgetStatus = "ACTIVE" | "ARCHIVED";

export type BudgetPeriodType = "MONTHLY" | "CUSTOM";

export type BudgetHealthStatus = "ON_TRACK" | "WARNING" | "EXCEEDED";

/** Presupuesto tal como lo devuelve el backend (S10). */
export interface BudgetView {
	id: string;
	workspaceId: string;
	categoryId: string;
	name: string;
	periodType: BudgetPeriodType;
	startDate: string;
	endDate: string;
	limitAmount: number;
	rolloverAmount: number;
	effectiveLimit: number;
	currency: string;
	rolloverEnabled: boolean;
	allowNegativeRollover: boolean;
	alertThresholds: number[];
	status: BudgetStatus;
	closedAt: string | null;
	parentBudgetId: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface BudgetProgressView extends BudgetView {
	spentAmount: number;
	remainingAmount: number;
	usagePercent: number;
	projectedSpent: number;
	healthStatus: BudgetHealthStatus;
	triggeredThresholds: number[];
}

export interface BudgetRolloverView {
	id: string;
	sourceBudgetId: string;
	targetBudgetId: string | null;
	periodStart: string;
	periodEnd: string;
	baseLimit: number;
	spentAmount: number;
	carriedAmount: number;
	closedAt: string;
}

export interface ClosedBudgetPeriodResponse {
	closedBudget: BudgetView;
	rollover: BudgetRolloverView;
	nextBudget: BudgetView | null;
	alreadyClosed: boolean;
}

export interface CloseExpiredBudgetPeriodsData {
	closed: ClosedBudgetPeriodResponse[];
}

export interface BudgetListData {
	items: BudgetView[];
}

export interface BudgetProgressListData {
	items: BudgetProgressView[];
}

export interface BudgetListParams {
	status?: BudgetStatus;
	categoryId?: string;
}

export interface BudgetProgressParams {
	status?: BudgetStatus;
	categoryId?: string;
	from?: string;
	to?: string;
}

/** Cuerpo exacto de `POST /api/v1/budgets` (S10). */
export interface CreateBudgetPayload {
	categoryId: string;
	name: string;
	periodType: BudgetPeriodType;
	startDate: string;
	endDate: string;
	limitAmount: number;
	currency?: string;
	rolloverEnabled?: boolean;
	allowNegativeRollover?: boolean;
	alertThresholds?: number[];
}

/** Cuerpo parcial de `PATCH /api/v1/budgets/{id}` (S10). */
export interface UpdateBudgetPayload {
	name?: string;
	limitAmount?: number;
	rolloverEnabled?: boolean;
	allowNegativeRollover?: boolean;
	alertThresholds?: number[];
	status?: BudgetStatus;
}

/** Valores del formulario de alta y edición de presupuestos. */
export interface BudgetFormValues {
	categoryId: string;
	name: string;
	periodType: BudgetPeriodType;
	startDate: string;
	endDate: string;
	limitAmount: string;
	rolloverEnabled: boolean;
	allowNegativeRollover: boolean;
	alertThresholds?: number[];
}

export type NotificationSeverity = "INFO" | "WARNING" | "CRITICAL";

export type NotificationType =
	| "BUDGET_THRESHOLD"
	| "UPCOMING_INSTALLMENT"
	| "OVERDUE_DEBT"
	| "UNUSUAL_SPENDING"
	| "PENDING_SYNC";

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

export interface NotificationEvaluateData {
	evaluatedAt: string;
	createdCount: number;
	reactivatedCount: number;
	activeCount: number;
	resolvedCount: number;
	items: NotificationView[];
}

export interface MarkAllNotificationsReadPayload {
	type?: NotificationType;
	severity?: NotificationSeverity;
}

export interface MarkAllNotificationsReadData {
	markedCount: number;
}

export interface BudgetApiError {
	fieldErrors: Record<string, string>;
	message?: string;
}

export interface UpdateBudgetVariables {
	id: string;
	payload: UpdateBudgetPayload;
}
