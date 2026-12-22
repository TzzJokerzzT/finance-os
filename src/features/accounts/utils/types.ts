/** Tipos soportados por la API de cuentas (S2/S3). */
export type AccountType =
	| "SAVINGS"
	| "CHECKING"
	| "CASH"
	| "DIGITAL_WALLET"
	| "CREDIT_CARD"
	| "INVESTMENT";

export type AccountNature = "ASSET" | "LIABILITY";

export type AccountCurrency = "COP" | "USD" | "EUR";

/** Cuenta tal como la devuelve el backend (S3). */
export interface Account {
	id: string;
	workspaceId: string;
	ledgerAccountId: string;
	name: string;
	institution: string | null;
	type: AccountType;
	nature: AccountNature;
	currency: string;
	initialBalance: number;
	currentBalance: number;
	openedAt: string;
	isActive: boolean;
	creditLimit: number | null;
	availableCredit: number | null;
	billingDay: number | null;
	paymentDueDay: number | null;
	createdAt: string;
	updatedAt: string;
}

export interface AccountPagination {
	total: number;
	limit: number;
	offset: number;
}

export interface AccountListData {
	items: Account[];
	pagination: AccountPagination;
}

export interface AccountListParams {
	type?: AccountType;
	includeInactive?: boolean;
	limit?: number;
	offset?: number;
}

/** Cuerpo exacto de `POST /api/v1/accounts` (S3). */
export interface CreateAccountPayload {
	name: string;
	type: AccountType;
	institution?: string;
	currency?: AccountCurrency;
	initialBalance?: number;
	openedAt?: string;
	creditLimit?: number;
	billingDay?: number;
	paymentDueDay?: number;
}

/** Cuerpo parcial de `PATCH /api/v1/accounts/{id}` (S3). */
export interface UpdateAccountPayload {
	name?: string;
	institution?: string | null;
	isActive?: boolean;
	creditLimit?: number;
	billingDay?: number | null;
	paymentDueDay?: number | null;
}

/** Valores que maneja el formulario de alta/edición. */
export type AccountFormValues = {
	name: string;
	institution: string;
	type: AccountType;
	currency: AccountCurrency;
	initialBalance: string;
	openedAt: string;
	creditLimit: string;
	billingDay: string;
	paymentDueDay: string;
	/** Solo se usa al editar; en el alta se omite. */
	isActive?: boolean;
};

/** Campos del formulario que pueden recibir un error del backend. */
export const ACCOUNT_FIELDS = [
	"name",
	"institution",
	"type",
	"currency",
	"initialBalance",
	"openedAt",
	"creditLimit",
	"billingDay",
	"paymentDueDay",
] as const;

export type AccountField = (typeof ACCOUNT_FIELDS)[number];

export type AccountFieldErrors = Partial<Record<AccountField, string>>;

export interface AccountApiError {
	fieldErrors: AccountFieldErrors;
	message?: string;
}

export interface UpdateAccountVariables {
	id: string;
	payload: UpdateAccountPayload;
}
