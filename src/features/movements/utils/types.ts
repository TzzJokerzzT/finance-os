import type { AllowedAttachmentContentType } from "./attachment-validation";

/** Tipos de transacción que devuelve la API de movimientos (S11). */
export type TransactionType =
	| "INCOME"
	| "EXPENSE"
	| "TRANSFER"
	| "ADJUSTMENT"
	| "CREDIT_CARD_PURCHASE"
	| "CREDIT_CARD_PAYMENT"
	| "DEBT_PAYMENT"
	| "GOAL_ALLOCATION"
	| "REVERSAL";

export type TransactionStatus = "DRAFT" | "POSTED";

/** Tipos que se registran desde el formulario de alta (S11). */
export type CreateTransactionType = "INCOME" | "EXPENSE" | "TRANSFER";

export type TransactionSortBy = "occurredAt" | "amount";

export type SortDirection = "asc" | "desc";

export interface TransactionJournalEntry {
	id: string;
	ledgerAccountId: string;
	debit: number;
	credit: number;
	currency: string;
}

/** Movimiento tal como lo devuelve el backend (S11). */
export interface Transaction {
	id: string;
	workspaceId: string;
	type: TransactionType;
	status: TransactionStatus;
	accountId: string;
	destinationAccountId: string | null;
	categoryId: string | null;
	amount: number;
	currency: string;
	occurredAt: string;
	postedAt: string | null;
	description: string;
	notes: string | null;
	reason: string | null;
	installments: number | null;
	idempotencyKey: string | null;
	reversalOfId: string | null;
	replacedById: string | null;
	reversedAt: string | null;
	tags: string[];
	journalEntries: TransactionJournalEntry[];
	attachmentCount?: number;
	attachments?: TransactionAttachmentView[];
	createdAt: string;
	updatedAt: string;
}

/** Autor que subió un adjunto (puede venir nulo en datos antiguos). */
export interface TransactionAttachmentUploader {
	id: string;
	displayName: string | null;
	email: string | null;
}

/** Adjunto confirmado de un movimiento (S2). */
export interface TransactionAttachmentView {
	id: string;
	transactionId: string;
	originalFilename: string;
	contentType: string;
	sizeBytes: number;
	sha256: string | null;
	uploadedBy: TransactionAttachmentUploader | null;
	confirmedAt: string | null;
	createdAt: string;
	canDelete: boolean;
}

/** Cuerpo exacto de `POST /api/v1/transactions/{id}/attachments/upload-intent` (S1). */
export interface AttachmentUploadIntentPayload {
	filename: string;
	contentType: AllowedAttachmentContentType;
	sizeBytes: number;
}

/** Respuesta de `upload-intent` (S1). */
export interface AttachmentUploadIntentData {
	attachmentId: string;
	transactionId: string;
	originalFilename: string;
	uploadUrl: string;
	expiresAt: string;
	maxSizeBytes: number;
	requiredHeaders: Record<string, string>;
}

/** Respuesta de `GET .../attachments/{attachmentId}/download` (S3). */
export interface AttachmentDownloadData {
	attachmentId: string;
	transactionId: string;
	originalFilename: string;
	contentType: string;
	sizeBytes: number;
	downloadUrl: string;
	downloadUrlExpiresAt: string;
}

export interface TransactionListParams {
	from?: string;
	to?: string;
	type?: TransactionType;
	accountId?: string;
	categoryId?: string;
	status?: TransactionStatus;
	search?: string;
	sortBy?: TransactionSortBy;
	sortDir?: SortDirection;
	limit?: number;
	cursor?: string;
}

export interface TransactionListData {
	items: Transaction[];
	nextCursor: string | null;
}

/** Cuerpo exacto de `POST /api/v1/transactions` (S11). */
export interface CreateTransactionPayload {
	type: CreateTransactionType;
	status?: TransactionStatus;
	accountId: string;
	destinationAccountId?: string;
	categoryId?: string;
	amount: number;
	occurredAt: string;
	description: string;
	notes?: string;
	tags?: string[];
	idempotencyKey?: string;
}

/** Cuerpo parcial de `PATCH /api/v1/transactions/{id}` sobre borradores. */
export interface UpdateDraftPayload {
	accountId?: string;
	destinationAccountId?: string;
	categoryId?: string;
	amount?: number;
	occurredAt?: string;
	description?: string;
	notes?: string | null;
	tags?: string[];
}

/** Cuerpo de `POST /api/v1/transactions/{id}/reverse` (S11). */
export interface ReverseTransactionPayload {
	reason: string;
	idempotencyKey?: string;
}

export interface ReverseTransactionData {
	reversal: Transaction;
	replacement: Transaction | null;
}

/** Cuerpo de `POST /api/v1/accounts/{id}/adjust` (S11). */
export interface AdjustBalancePayload {
	targetBalance: number;
	reason: string;
	occurredAt?: string;
	idempotencyKey?: string;
}

/** Cuerpo de `POST /api/v1/accounts/{id}/credit-card/purchase`. */
export interface CreateCreditCardPurchasePayload {
	categoryId: string;
	amount: number;
	occurredAt: string;
	description: string;
	notes?: string;
	installments?: number;
	idempotencyKey?: string;
}

/** Cuerpo de `POST /api/v1/accounts/{id}/credit-card/payment`. */
export interface CreateCreditCardPaymentPayload {
	sourceAccountId: string;
	amount: number;
	occurredAt: string;
	description: string;
	notes?: string;
	idempotencyKey?: string;
}

export interface CreditCardPurchaseVariables {
	accountId: string;
	payload: CreateCreditCardPurchasePayload;
}

export interface CreditCardPaymentVariables {
	accountId: string;
	payload: CreateCreditCardPaymentPayload;
}

export type CategoryType = "INCOME" | "EXPENSE";

export interface Category {
	id: string;
	workspaceId: string;
	parentId: string | null;
	ledgerAccountId: string;
	name: string;
	type: CategoryType;
	isSystem: boolean;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface CategoryTreeNode extends Category {
	children: CategoryTreeNode[];
}

export interface CategoryListParams {
	type?: CategoryType;
	includeInactive?: boolean;
}

export interface CategoryListData {
	items: Category[];
	tree: CategoryTreeNode[];
}

/** Cuerpo de `POST /api/v1/categories` (S11). */
export interface CreateCategoryPayload {
	name: string;
	type: CategoryType;
	parentId?: string | null;
}

/** Cuerpo parcial de `PATCH /api/v1/categories/{id}` (S11). */
export interface UpdateCategoryPayload {
	name?: string;
	parentId?: string | null;
	isActive?: boolean;
}

export interface TransactionApiError {
	fieldErrors: Record<string, string>;
	message?: string;
}

export interface UpdateDraftTransactionVariables {
	id: string;
	payload: UpdateDraftPayload;
}

export interface ReverseTransactionVariables {
	id: string;
	payload: ReverseTransactionPayload;
}

export interface AdjustBalanceVariables {
	accountId: string;
	payload: AdjustBalancePayload;
}

export interface UpdateCategoryVariables {
	id: string;
	payload: UpdateCategoryPayload;
}

/** Valores del formulario de ingreso, gasto y transferencia. */
export interface TransactionFormValues {
	type: CreateTransactionType;
	accountId: string;
	destinationAccountId: string;
	categoryId: string;
	amount: string;
	occurredAt: string;
	description: string;
	notes: string;
	tags?: string[];
	idempotencyKey?: string;
	status?: TransactionStatus;
}

/** Valores del formulario «Pagar tarjeta». */
export interface CardPaymentFormValues {
	cardId: string;
	sourceAccountId: string;
	amount: string;
	occurredAt: string;
	description: string;
	notes: string;
	idempotencyKey?: string;
}

/** Valores del formulario de ajuste de saldo. */
export interface AdjustmentFormValues {
	accountId: string;
	targetBalance: string;
	reason: string;
	occurredAt: string;
	idempotencyKey?: string;
}

/** Valores del formulario de reversión con motivo. */
export interface ReverseTransactionFormValues {
	reason: string;
	idempotencyKey?: string;
}

/** Valores del formulario de alta y edición de categorías. */
export interface CategoryFormValues {
	name: string;
	type: CategoryType;
	parentId: string;
	isActive?: boolean;
}

export const TRANSACTION_FIELDS = [
	"type",
	"accountId",
	"destinationAccountId",
	"categoryId",
	"amount",
	"occurredAt",
	"description",
	"notes",
	"reason",
	"targetBalance",
] as const;

export type TransactionField = (typeof TRANSACTION_FIELDS)[number];

export const CATEGORY_FIELDS = [
	"name",
	"type",
	"parentId",
	"isActive",
] as const;

export type CategoryField = (typeof CATEGORY_FIELDS)[number];
