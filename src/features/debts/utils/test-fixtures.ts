import type {
	AmortizationScheduleView,
	DebtListData,
	DebtPaymentListData,
	DebtPaymentView,
	DebtView,
	ExtraPaymentSimulationView,
} from "./types";

export const DEBT_FIXTURE: DebtView = {
	id: "debt_1",
	workspaceId: "ws_1",
	ledgerAccountId: "led_1",
	name: "Crédito libre inversión",
	creditor: "Bancolombia",
	type: "PERSONAL_LOAN",
	currency: "COP",
	initialPrincipal: 5000000,
	paidPrincipal: 500000,
	remainingPrincipal: 4500000,
	annualRateBps: 1940,
	annualRatePercent: 19.4,
	interestMethod: "FRENCH",
	installmentAmount: 250000,
	frequency: "MONTHLY",
	totalInstallments: 36,
	paidInstallments: 2,
	startDate: "2026-01-01T00:00:00.000Z",
	nextDueDate: "2026-03-01T00:00:00.000Z",
	status: "ACTIVE",
	notes: null,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-02-01T00:00:00.000Z",
};

export const DEBT_LIST_FIXTURE: DebtListData = {
	items: [DEBT_FIXTURE],
};

export const DEBT_PAYMENT_FIXTURE: DebtPaymentView = {
	id: "payment_1",
	debtId: "debt_1",
	transactionId: "tx_1",
	sourceAccountId: "acc_1",
	totalAmount: 250000,
	principalAmount: 200000,
	interestAmount: 40000,
	insuranceAmount: 10000,
	feesAmount: 0,
	occurredAt: "2026-03-01T00:00:00.000Z",
	notes: null,
	createdAt: "2026-03-01T00:00:00.000Z",
};

export const DEBT_PAYMENT_LIST_FIXTURE: DebtPaymentListData = {
	items: [DEBT_PAYMENT_FIXTURE],
};

export const AMORTIZATION_FIXTURE: AmortizationScheduleView = {
	roundingPolicy: "HALF_UP_MINOR_UNITS",
	interestMethod: "FRENCH",
	frequency: "MONTHLY",
	annualRateBps: 1940,
	startingPrincipal: 4500000,
	installments: [
		{
			installmentNumber: 3,
			dueDate: "2026-03-01T00:00:00.000Z",
			openingBalance: 4500000,
			principalAmount: 177250,
			interestAmount: 72750,
			extraPrincipalAmount: 0,
			totalPayment: 250000,
			closingBalance: 4322750,
		},
	],
	totalPrincipal: 4500000,
	totalInterest: 1200000,
	totalPayment: 5700000,
	estimatedPayoffDate: "2028-12-01T00:00:00.000Z",
};

export const SIMULATION_FIXTURE: ExtraPaymentSimulationView = {
	readOnly: true,
	simulationToken: "sim_1",
	strategy: "REDUCE_TERM",
	roundingPolicy: "HALF_UP_MINOR_UNITS",
	baseline: {
		installmentCount: 34,
		totalInterest: 1200000,
		totalPayment: 5700000,
		estimatedPayoffDate: "2028-12-01T00:00:00.000Z",
		averageInstallment: 250000,
	},
	simulated: AMORTIZATION_FIXTURE,
	savings: {
		interestSaved: 200000,
		installmentsSaved: 4,
		daysSaved: 120,
	},
};
