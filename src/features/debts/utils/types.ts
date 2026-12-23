/** Contrato de deudas y créditos (S10). */

export type DebtType = "PERSONAL_LOAN" | "BANK_LOAN" | "CREDIT_CARD" | "OTHER";

export type InterestMethod = "FRENCH" | "GERMAN" | "SIMPLE" | "ZERO_INTEREST";

export type DebtFrequency = "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "QUARTERLY";

export type DebtStatus = "ACTIVE" | "PAID_OFF" | "CANCELLED";

export type SimulationStrategy = "REDUCE_TERM" | "REDUCE_PAYMENT";

/** Deuda tal como la devuelve el backend (S10). */
export interface DebtView {
	id: string;
	workspaceId: string;
	ledgerAccountId: string;
	name: string;
	creditor: string;
	type: DebtType;
	currency: string;
	initialPrincipal: number;
	paidPrincipal: number;
	remainingPrincipal: number;
	annualRateBps: number;
	annualRatePercent: number;
	interestMethod: InterestMethod;
	installmentAmount: number | null;
	frequency: DebtFrequency;
	totalInstallments: number;
	paidInstallments: number;
	startDate: string;
	nextDueDate: string;
	status: DebtStatus;
	notes: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface DebtListData {
	items: DebtView[];
}

export interface DebtListParams {
	status?: DebtStatus;
}

/** Cuerpo exacto de `POST /api/v1/debts` (S10). */
export interface CreateDebtPayload {
	name: string;
	creditor: string;
	type: DebtType;
	currency?: string;
	initialPrincipal: number;
	annualRateBps: number;
	interestMethod: InterestMethod;
	installmentAmount?: number;
	frequency?: DebtFrequency;
	totalInstallments: number;
	startDate: string;
	nextDueDate?: string;
	notes?: string;
}

/** Cuerpo parcial de `PATCH /api/v1/debts/{id}` (S10). */
export interface UpdateDebtPayload {
	name?: string;
	creditor?: string;
	status?: "ACTIVE" | "CANCELLED";
	notes?: string | null;
}

/** Pago de deuda tal como lo devuelve el backend (S10). */
export interface DebtPaymentView {
	id: string;
	debtId: string;
	transactionId: string;
	sourceAccountId: string;
	totalAmount: number;
	principalAmount: number;
	interestAmount: number;
	insuranceAmount: number;
	feesAmount: number;
	occurredAt: string;
	notes: string | null;
	createdAt: string;
}

export interface DebtPaymentListData {
	items: DebtPaymentView[];
}

/** Cuerpo de `POST /api/v1/debts/{id}/payments` (S10). */
export interface RegisterDebtPaymentPayload {
	sourceAccountId: string;
	principalAmount: number;
	interestAmount?: number;
	insuranceAmount?: number;
	feesAmount?: number;
	occurredAt: string;
	notes?: string;
	idempotencyKey?: string;
}

export interface AmortizationInstallmentView {
	installmentNumber: number;
	dueDate: string;
	openingBalance: number;
	principalAmount: number;
	interestAmount: number;
	extraPrincipalAmount: number;
	totalPayment: number;
	closingBalance: number;
}

export interface AmortizationScheduleView {
	roundingPolicy: string;
	interestMethod: InterestMethod;
	frequency: DebtFrequency;
	annualRateBps: number;
	startingPrincipal: number;
	installments: AmortizationInstallmentView[];
	totalPrincipal: number;
	totalInterest: number;
	totalPayment: number;
	estimatedPayoffDate: string;
}

/** Cuerpo de `POST /api/v1/debts/{id}/simulate` (S10). */
export interface SimulateExtraPaymentsPayload {
	strategy?: SimulationStrategy;
	oneTimeExtraAmount?: number;
	recurringExtraAmount?: number;
	applyAtInstallment?: number;
}

export interface SimulationBaseline {
	installmentCount: number;
	totalInterest: number;
	totalPayment: number;
	estimatedPayoffDate: string;
	averageInstallment: number;
}

export interface SimulationSavings {
	interestSaved: number;
	installmentsSaved: number;
	daysSaved: number;
}

export interface ExtraPaymentSimulationView {
	readOnly: true;
	simulationToken: string;
	strategy: SimulationStrategy;
	roundingPolicy: string;
	baseline: SimulationBaseline;
	simulated: AmortizationScheduleView;
	savings: SimulationSavings;
}

/** Valores del formulario de alta y edición de deudas. */
export interface DebtFormValues {
	name: string;
	creditor: string;
	type: DebtType;
	currency: string;
	initialPrincipal: string;
	annualRatePercent: string;
	interestMethod: InterestMethod;
	installmentAmount: string;
	frequency: DebtFrequency;
	totalInstallments: string;
	startDate: string;
	nextDueDate: string;
	notes: string;
}

/** Valores del formulario de registro de pagos. */
export interface DebtPaymentFormValues {
	sourceAccountId: string;
	principalAmount: string;
	interestAmount: string;
	insuranceAmount: string;
	feesAmount: string;
	occurredAt: string;
	notes: string;
	idempotencyKey?: string;
}

/** Valores del formulario del simulador de abonos extra. */
export interface SimulationFormValues {
	strategy: SimulationStrategy;
	oneTimeExtraAmount: string;
	recurringExtraAmount: string;
	applyAtInstallment: string;
}

export interface DebtApiError {
	fieldErrors: Record<string, string>;
	message?: string;
}

export interface UpdateDebtVariables {
	id: string;
	payload: UpdateDebtPayload;
}

export interface RegisterDebtPaymentVariables {
	id: string;
	payload: RegisterDebtPaymentPayload;
}

export interface SimulateExtraPaymentsVariables {
	id: string;
	payload: SimulateExtraPaymentsPayload;
}
