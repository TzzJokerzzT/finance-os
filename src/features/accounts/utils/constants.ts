import type {
	AccountCurrency,
	AccountField,
	AccountFormValues,
	AccountType,
} from "./types";

export const ACCOUNT_TYPES = [
	"SAVINGS",
	"CHECKING",
	"CASH",
	"DIGITAL_WALLET",
	"CREDIT_CARD",
	"INVESTMENT",
] as const satisfies readonly AccountType[];

export const ACCOUNT_NATURES = ["ASSET", "LIABILITY"] as const;

export const ACCOUNT_CURRENCIES = [
	"COP",
	"USD",
	"EUR",
] as const satisfies readonly AccountCurrency[];

/** Etiquetas visibles del diseño (S4). */
export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
	SAVINGS: "Ahorro",
	CHECKING: "Corriente",
	CASH: "Efectivo",
	DIGITAL_WALLET: "Billetera digital",
	CREDIT_CARD: "Tarjeta de crédito",
	INVESTMENT: "Inversión",
};

export const ACCOUNT_CURRENCY_LABELS: Record<AccountCurrency, string> = {
	COP: "COP · peso colombiano",
	USD: "USD · dólar",
	EUR: "EUR · euro",
};

export const ACCOUNT_TYPE_OPTIONS: ReadonlyArray<{
	value: AccountType;
	label: string;
}> = ACCOUNT_TYPES.map((value) => ({
	value,
	label: ACCOUNT_TYPE_LABELS[value],
}));

export const ACCOUNT_CURRENCY_OPTIONS: ReadonlyArray<{
	value: AccountCurrency;
	label: string;
}> = ACCOUNT_CURRENCIES.map((value) => ({
	value,
	label: ACCOUNT_CURRENCY_LABELS[value],
}));

/**
 * Alias con los que el backend puede nombrar cada campo. Se normaliza la clave
 * (minúsculas y solo letras o números) para aceptar también `initial_balance`.
 */
export const ACCOUNT_FIELD_ALIASES: Record<string, AccountField> = {
	name: "name",
	accountname: "name",
	institution: "institution",
	type: "type",
	accounttype: "type",
	currency: "currency",
	initialbalance: "initialBalance",
	openedat: "openedAt",
	creditlimit: "creditLimit",
	billingday: "billingDay",
	paymentdueday: "paymentDueDay",
};

export const DEFAULT_ACCOUNT_FORM_VALUES: AccountFormValues = {
	name: "",
	institution: "",
	type: "SAVINGS",
	currency: "COP",
	initialBalance: "",
	openedAt: "",
	creditLimit: "",
	billingDay: "",
	paymentDueDay: "",
};
