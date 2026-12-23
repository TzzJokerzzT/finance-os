/** Contrato de metas de ahorro y aportes (S6). */

export type GoalPriority = "LOW" | "MEDIUM" | "HIGH";

export type GoalStatus = "ACTIVE" | "COMPLETED" | "PAUSED" | "CANCELLED";

export type GoalContributionKind = "CONTRIBUTION" | "WITHDRAWAL";

/** Meta de ahorro tal como la devuelve el backend (S6). */
export interface SavingsGoalView {
	id: string;
	workspaceId: string;
	accountId: string;
	ledgerAccountId: string;
	name: string;
	description: string | null;
	targetAmount: number;
	accumulatedAmount: number;
	remainingAmount: number;
	progressPercent: number;
	suggestedMonthlyContribution: number | null;
	estimatedCompletionDate: string | null;
	currency: string;
	targetDate: string | null;
	priority: GoalPriority;
	status: GoalStatus;
	createdAt: string;
	updatedAt: string;
}

export interface SavingsGoalListData {
	items: SavingsGoalView[];
}

export interface SavingsGoalListParams {
	status?: GoalStatus;
}

/** Cuerpo exacto de `POST /api/v1/savings-goals` (S6). */
export interface CreateSavingsGoalPayload {
	accountId: string;
	name: string;
	description?: string;
	targetAmount: number;
	targetDate?: string;
	priority?: GoalPriority;
}

/** Cuerpo parcial de `PATCH /api/v1/savings-goals/{id}` (S6). */
export interface UpdateSavingsGoalPayload {
	name?: string;
	description?: string | null;
	targetAmount?: number;
	targetDate?: string | null;
	priority?: GoalPriority;
	status?: GoalStatus;
}

/** Aporte o retiro de meta tal como lo devuelve el backend (S6). */
export interface GoalContributionView {
	id: string;
	goalId: string;
	transactionId: string;
	accountId: string;
	kind: GoalContributionKind;
	amount: number;
	occurredAt: string;
	notes: string | null;
	createdAt: string;
}

export interface GoalContributionListData {
	items: GoalContributionView[];
}

/** Cuerpo de `POST /api/v1/savings-goals/{id}/contributions` (S6). */
export interface CreateGoalContributionPayload {
	amount: number;
	occurredAt?: string;
	transactionId?: string;
	sourceAccountId?: string;
	notes?: string;
	idempotencyKey?: string;
}

/** Cuerpo de `POST /api/v1/savings-goals/{id}/withdrawals` (S6). */
export interface CreateGoalWithdrawalPayload {
	amount: number;
	occurredAt?: string;
	destinationAccountId?: string;
	notes?: string;
	idempotencyKey?: string;
}

/** Valores del formulario de alta y edición de metas de ahorro. */
export interface SavingsGoalFormValues {
	name: string;
	description: string;
	targetAmount: string;
	targetDate: string;
	priority: GoalPriority;
	accountId: string;
	status?: GoalStatus;
}

/** Valores del formulario de registro de aportes a una meta. */
export interface GoalContributionFormValues {
	accountId: string;
	amount: string;
	occurredAt: string;
	notes: string;
	transactionId?: string;
	idempotencyKey?: string;
}

/** Valores del formulario de retiro de una meta. */
export interface GoalWithdrawalFormValues {
	amount: string;
	destinationAccountId: string;
	occurredAt: string;
	notes: string;
	idempotencyKey?: string;
}

export interface GoalApiError {
	fieldErrors: Record<string, string>;
	message?: string;
}

export interface UpdateSavingsGoalVariables {
	id: string;
	payload: UpdateSavingsGoalPayload;
}

export interface CreateGoalContributionVariables {
	id: string;
	payload: CreateGoalContributionPayload;
}

export interface CreateGoalWithdrawalVariables {
	id: string;
	payload: CreateGoalWithdrawalPayload;
}
