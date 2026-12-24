import type {
	GoalContributionListData,
	GoalContributionView,
	SavingsGoalListData,
	SavingsGoalView,
} from "./types";

export const GOAL_FIXTURE: SavingsGoalView = {
	id: "goal_1",
	workspaceId: "ws_1",
	accountId: "acc_1",
	ledgerAccountId: "led_goal_1",
	name: "Viaje a Japón",
	description: "Ahorro para el viaje",
	targetAmount: 5000000,
	accumulatedAmount: 3000000,
	remainingAmount: 2000000,
	progressPercent: 60,
	suggestedMonthlyContribution: 500000,
	estimatedCompletionDate: "2027-07-01T00:00:00.000Z",
	currency: "COP",
	targetDate: "2027-07-01T00:00:00.000Z",
	priority: "HIGH",
	status: "ACTIVE",
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-03-01T00:00:00.000Z",
};

export const GOAL_LIST_FIXTURE: SavingsGoalListData = {
	items: [GOAL_FIXTURE],
};

export const GOAL_CONTRIBUTION_FIXTURE: GoalContributionView = {
	id: "contrib_1",
	goalId: "goal_1",
	transactionId: "tx_1",
	accountId: "acc_1",
	kind: "CONTRIBUTION",
	amount: 500000,
	occurredAt: "2026-03-01T00:00:00.000Z",
	notes: null,
	createdAt: "2026-03-01T00:00:00.000Z",
};

export const GOAL_CONTRIBUTION_LIST_FIXTURE: GoalContributionListData = {
	items: [GOAL_CONTRIBUTION_FIXTURE],
};

export const GOAL_WITHDRAWAL_FIXTURE: GoalContributionView = {
	...GOAL_CONTRIBUTION_FIXTURE,
	id: "contrib_2",
	transactionId: "tx_2",
	kind: "WITHDRAWAL",
	amount: 200000,
	occurredAt: "2026-04-01T00:00:00.000Z",
	notes: "Retiro parcial",
	createdAt: "2026-04-01T00:00:00.000Z",
};
