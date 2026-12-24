import type {
	DebtFormValues,
	DebtFrequency,
	DebtPaymentFormValues,
	DebtStatus,
	DebtType,
	InterestMethod,
	SimulationFormValues,
	SimulationStrategy,
} from "./types";

export const DEBT_TYPES = [
	"PERSONAL_LOAN",
	"BANK_LOAN",
	"CREDIT_CARD",
	"OTHER",
] as const satisfies readonly DebtType[];

export const INTEREST_METHODS = [
	"FRENCH",
	"GERMAN",
	"SIMPLE",
	"ZERO_INTEREST",
] as const satisfies readonly InterestMethod[];

export const DEBT_FREQUENCIES = [
	"WEEKLY",
	"BIWEEKLY",
	"MONTHLY",
	"QUARTERLY",
] as const satisfies readonly DebtFrequency[];

export const DEBT_STATUSES = [
	"ACTIVE",
	"PAID_OFF",
	"CANCELLED",
] as const satisfies readonly DebtStatus[];

export const SIMULATION_STRATEGIES = [
	"REDUCE_TERM",
	"REDUCE_PAYMENT",
] as const satisfies readonly SimulationStrategy[];

export const DEBT_TYPE_LABELS: Record<DebtType, string> = {
	PERSONAL_LOAN: "Préstamo personal",
	BANK_LOAN: "Préstamo bancario",
	CREDIT_CARD: "Tarjeta de crédito",
	OTHER: "Otra obligación",
};

export const INTEREST_METHOD_LABELS: Record<InterestMethod, string> = {
	FRENCH: "Francés (cuota fija)",
	GERMAN: "Alemán (capital fijo)",
	SIMPLE: "Interés simple",
	ZERO_INTEREST: "Sin interés",
};

export const DEBT_FREQUENCY_LABELS: Record<DebtFrequency, string> = {
	WEEKLY: "Semanal",
	BIWEEKLY: "Quincenal",
	MONTHLY: "Mensual",
	QUARTERLY: "Trimestral",
};

export const DEBT_STATUS_LABELS: Record<DebtStatus, string> = {
	ACTIVE: "Activa",
	PAID_OFF: "Pagada",
	CANCELLED: "Cancelada",
};

export const SIMULATION_STRATEGY_LABELS: Record<SimulationStrategy, string> = {
	REDUCE_TERM: "Reducir plazo",
	REDUCE_PAYMENT: "Reducir cuota",
};

/** Opciones con la forma `{ id, label }` que consumen `Select` y `ComboBox`. */
export const DEBT_TYPE_OPTIONS: ReadonlyArray<{
	id: DebtType;
	label: string;
}> = DEBT_TYPES.map((id) => ({
	id,
	label: DEBT_TYPE_LABELS[id],
}));

export const INTEREST_METHOD_OPTIONS: ReadonlyArray<{
	id: InterestMethod;
	label: string;
}> = INTEREST_METHODS.map((id) => ({
	id,
	label: INTEREST_METHOD_LABELS[id],
}));

export const DEBT_FREQUENCY_OPTIONS: ReadonlyArray<{
	id: DebtFrequency;
	label: string;
}> = DEBT_FREQUENCIES.map((id) => ({
	id,
	label: DEBT_FREQUENCY_LABELS[id],
}));

export const DEBT_STATUS_OPTIONS: ReadonlyArray<{
	id: DebtStatus;
	label: string;
}> = DEBT_STATUSES.map((id) => ({
	id,
	label: DEBT_STATUS_LABELS[id],
}));

export const SIMULATION_STRATEGY_OPTIONS: ReadonlyArray<{
	id: SimulationStrategy;
	label: string;
}> = SIMULATION_STRATEGIES.map((id) => ({
	id,
	label: SIMULATION_STRATEGY_LABELS[id],
}));

/**
 * Alias con los que el backend puede nombrar cada campo. Las claves están
 * normalizadas (minúsculas y solo letras o números) para aceptar también
 * `initial_principal`, `annual_rate_bps` o `source_account_id`.
 */
export const FIELD_ALIASES: Record<string, string> = {
	name: "name",
	debtname: "name",
	creditor: "creditor",
	acreedor: "creditor",
	type: "type",
	debttype: "type",
	tipodeuda: "type",
	currency: "currency",
	moneda: "currency",
	initialprincipal: "initialPrincipal",
	principal: "initialPrincipal",
	initialcapital: "initialPrincipal",
	annualratebps: "annualRateBps",
	ratebps: "annualRateBps",
	annualratepercent: "annualRatePercent",
	annualrate: "annualRatePercent",
	rate: "annualRatePercent",
	tasa: "annualRatePercent",
	interestmethod: "interestMethod",
	method: "interestMethod",
	installmentamount: "installmentAmount",
	installment: "installmentAmount",
	cuota: "installmentAmount",
	frequency: "frequency",
	frecuencia: "frequency",
	totalinstallments: "totalInstallments",
	installments: "totalInstallments",
	cuotas: "totalInstallments",
	startdate: "startDate",
	start: "startDate",
	nextduedate: "nextDueDate",
	duedate: "nextDueDate",
	vencimiento: "nextDueDate",
	status: "status",
	estado: "status",
	notes: "notes",
	note: "notes",
	notas: "notes",
	sourceaccountid: "sourceAccountId",
	accountid: "sourceAccountId",
	account: "sourceAccountId",
	originaccountid: "sourceAccountId",
	principalamount: "principalAmount",
	capital: "principalAmount",
	interestamount: "interestAmount",
	interest: "interestAmount",
	interes: "interestAmount",
	insuranceamount: "insuranceAmount",
	insurance: "insuranceAmount",
	seguro: "insuranceAmount",
	feesamount: "feesAmount",
	fees: "feesAmount",
	comisiones: "feesAmount",
	totalamount: "totalAmount",
	total: "totalAmount",
	occurredat: "occurredAt",
	occurred: "occurredAt",
	date: "occurredAt",
	paymentdate: "occurredAt",
	strategy: "strategy",
	estrategia: "strategy",
	onetimeextraamount: "oneTimeExtraAmount",
	recurringextraamount: "recurringExtraAmount",
	applyatinstallment: "applyAtInstallment",
	idempotencykey: "idempotencyKey",
	debtid: "debtId",
};

export const DEFAULT_DEBT_FORM_VALUES: DebtFormValues = {
	name: "",
	creditor: "",
	type: "PERSONAL_LOAN",
	currency: "COP",
	initialPrincipal: "",
	annualRatePercent: "",
	interestMethod: "FRENCH",
	installmentAmount: "",
	frequency: "MONTHLY",
	totalInstallments: "",
	startDate: "",
	nextDueDate: "",
	notes: "",
};

export const DEFAULT_DEBT_PAYMENT_FORM_VALUES: DebtPaymentFormValues = {
	sourceAccountId: "",
	principalAmount: "",
	interestAmount: "0",
	insuranceAmount: "0",
	feesAmount: "0",
	occurredAt: "",
	notes: "",
};

export const DEFAULT_SIMULATION_FORM_VALUES: SimulationFormValues = {
	strategy: "REDUCE_TERM",
	oneTimeExtraAmount: "0",
	recurringExtraAmount: "0",
	applyAtInstallment: "1",
};
