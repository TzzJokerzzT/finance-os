import type {
	AdjustmentFormValues,
	CardPaymentFormValues,
	CategoryFormValues,
	CategoryType,
	CreateTransactionType,
	ReverseTransactionFormValues,
	TransactionFormValues,
	TransactionStatus,
	TransactionType,
} from "./types";

export const TRANSACTION_TYPES = [
	"INCOME",
	"EXPENSE",
	"TRANSFER",
	"ADJUSTMENT",
	"CREDIT_CARD_PURCHASE",
	"CREDIT_CARD_PAYMENT",
	"DEBT_PAYMENT",
	"GOAL_ALLOCATION",
	"REVERSAL",
] as const satisfies readonly TransactionType[];

export const CREATE_TRANSACTION_TYPES = [
	"INCOME",
	"EXPENSE",
	"TRANSFER",
] as const satisfies readonly CreateTransactionType[];

export const TRANSACTION_STATUSES = [
	"DRAFT",
	"POSTED",
] as const satisfies readonly TransactionStatus[];

export const CATEGORY_TYPES = [
	"INCOME",
	"EXPENSE",
] as const satisfies readonly CategoryType[];

/** Etiquetas visibles del diseño (S9). */
export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
	INCOME: "Ingreso",
	EXPENSE: "Gasto",
	TRANSFER: "Transferencia",
	ADJUSTMENT: "Ajuste",
	CREDIT_CARD_PURCHASE: "Compra con tarjeta",
	CREDIT_CARD_PAYMENT: "Pago de tarjeta",
	DEBT_PAYMENT: "Pago de deuda",
	GOAL_ALLOCATION: "Aporte a meta",
	REVERSAL: "Reversión",
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
	DRAFT: "Borrador",
	POSTED: "Registrado",
};

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
	INCOME: "Ingreso",
	EXPENSE: "Gasto",
};

/** Opciones con la forma `{ id, label }` que consumen `Select` y `ComboBox`. */
export const TRANSACTION_TYPE_OPTIONS: ReadonlyArray<{
	id: TransactionType;
	label: string;
}> = TRANSACTION_TYPES.map((id) => ({
	id,
	label: TRANSACTION_TYPE_LABELS[id],
}));

export const TRANSACTION_STATUS_OPTIONS: ReadonlyArray<{
	id: TransactionStatus;
	label: string;
}> = TRANSACTION_STATUSES.map((id) => ({
	id,
	label: TRANSACTION_STATUS_LABELS[id],
}));

export const CATEGORY_TYPE_OPTIONS: ReadonlyArray<{
	id: CategoryType;
	label: string;
}> = CATEGORY_TYPES.map((id) => ({
	id,
	label: CATEGORY_TYPE_LABELS[id],
}));

/**
 * Alias con los que el backend puede nombrar cada campo. Las claves están
 * normalizadas (minúsculas y solo letras o números) para aceptar también
 * `destination_account_id` o `parentId`.
 */
export const FIELD_ALIASES: Record<string, string> = {
	accountid: "accountId",
	account: "accountId",
	originaccountid: "accountId",
	sourceaccountid: "accountId",
	destinationaccountid: "destinationAccountId",
	destinationaccount: "destinationAccountId",
	destination: "destinationAccountId",
	categoryid: "categoryId",
	category: "categoryId",
	amount: "amount",
	money: "amount",
	occurredat: "occurredAt",
	occurred: "occurredAt",
	date: "occurredAt",
	description: "description",
	notes: "notes",
	note: "notes",
	tags: "tags",
	reason: "reason",
	motivo: "reason",
	targetbalance: "targetBalance",
	target: "targetBalance",
	type: "type",
	transactiontype: "type",
	status: "status",
	name: "name",
	categoryname: "name",
	parentid: "parentId",
	parent: "parentId",
	isactive: "isActive",
	currency: "currency",
	idempotencykey: "idempotencyKey",
};

export const DEFAULT_TRANSACTION_FORM_VALUES: TransactionFormValues = {
	type: "INCOME",
	accountId: "",
	destinationAccountId: "",
	categoryId: "",
	amount: "",
	occurredAt: "",
	description: "",
	notes: "",
};

export const DEFAULT_CARD_PAYMENT_FORM_VALUES: CardPaymentFormValues = {
	cardId: "",
	sourceAccountId: "",
	amount: "",
	occurredAt: "",
	description: "",
	notes: "",
};

export const DEFAULT_ADJUSTMENT_FORM_VALUES: AdjustmentFormValues = {
	accountId: "",
	targetBalance: "",
	reason: "",
	occurredAt: "",
};

export const DEFAULT_REVERSE_TRANSACTION_FORM_VALUES: ReverseTransactionFormValues =
	{
		reason: "",
	};

export const DEFAULT_CATEGORY_FORM_VALUES: CategoryFormValues = {
	name: "",
	type: "EXPENSE",
	parentId: "",
	isActive: true,
};
