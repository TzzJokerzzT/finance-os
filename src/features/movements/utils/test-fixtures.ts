import type {
	AttachmentDownloadData,
	AttachmentUploadIntentData,
	Category,
	CategoryListData,
	CategoryTreeNode,
	ReverseTransactionData,
	Transaction,
	TransactionAttachmentView,
	TransactionListData,
} from "./types";

export const TRANSACTION_FIXTURE: Transaction = {
	id: "txn_1",
	workspaceId: "ws_1",
	type: "EXPENSE",
	status: "POSTED",
	accountId: "acc_1",
	destinationAccountId: null,
	categoryId: "cat_1",
	amount: 1500000,
	currency: "COP",
	occurredAt: "2024-12-31T00:00:00.000Z",
	postedAt: "2024-12-31T10:00:00.000Z",
	description: "Compra de mercado",
	notes: "sin factura",
	reason: null,
	installments: null,
	idempotencyKey: null,
	reversalOfId: null,
	replacedById: null,
	reversedAt: null,
	tags: [],
	journalEntries: [
		{
			id: "entry_1",
			ledgerAccountId: "led_1",
			debit: 1500000,
			credit: 0,
			currency: "COP",
		},
	],
	createdAt: "2024-12-31T10:00:00.000Z",
	updatedAt: "2024-12-31T10:00:00.000Z",
};

export const TRANSACTION_LIST_FIXTURE: TransactionListData = {
	items: [TRANSACTION_FIXTURE],
	nextCursor: "cursor_2",
};

export const REVERSE_TRANSACTION_DATA_FIXTURE: ReverseTransactionData = {
	reversal: {
		...TRANSACTION_FIXTURE,
		id: "txn_rev_1",
		type: "REVERSAL",
		reversalOfId: TRANSACTION_FIXTURE.id,
		description: "Reversión de Compra de mercado",
	},
	replacement: null,
};

export const CATEGORY_FIXTURE: Category = {
	id: "cat_1",
	workspaceId: "ws_1",
	parentId: null,
	ledgerAccountId: "led_cat_1",
	name: "Alimentación",
	type: "EXPENSE",
	isSystem: false,
	isActive: true,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

export const CATEGORY_TREE_FIXTURE: CategoryTreeNode = {
	...CATEGORY_FIXTURE,
	children: [],
};

export const CATEGORY_LIST_FIXTURE: CategoryListData = {
	items: [CATEGORY_FIXTURE],
	tree: [CATEGORY_TREE_FIXTURE],
};

export const TRANSACTION_ID = "11111111-1111-4111-8111-111111111111";
export const ATTACHMENT_ID = "22222222-2222-4222-8222-222222222222";

export const ATTACHMENT_FIXTURE: TransactionAttachmentView = {
	id: ATTACHMENT_ID,
	transactionId: TRANSACTION_ID,
	originalFilename: "factura.pdf",
	contentType: "application/pdf",
	sizeBytes: 2048,
	sha256: "a".repeat(64),
	uploadedBy: {
		id: "user_1",
		displayName: "Ana Pérez",
		email: "ana@financeos.invalid",
	},
	confirmedAt: "2025-01-10T12:05:00.000Z",
	createdAt: "2025-01-10T12:00:00.000Z",
	canDelete: true,
};

export const ATTACHMENT_UPLOAD_INTENT_FIXTURE: AttachmentUploadIntentData = {
	attachmentId: ATTACHMENT_ID,
	transactionId: TRANSACTION_ID,
	originalFilename: "factura.pdf",
	uploadUrl: "https://uploads.financeos.invalid/bucket/att_1?signature=abc",
	expiresAt: "2025-01-10T12:05:00.000Z",
	maxSizeBytes: 10_485_760,
	requiredHeaders: { "Content-Type": "application/pdf" },
};

export const ATTACHMENT_DOWNLOAD_FIXTURE: AttachmentDownloadData = {
	attachmentId: ATTACHMENT_ID,
	transactionId: TRANSACTION_ID,
	originalFilename: "factura.pdf",
	contentType: "application/pdf",
	sizeBytes: 2048,
	downloadUrl: "https://downloads.financeos.invalid/bucket/att_1?signature=xyz",
	downloadUrlExpiresAt: "2025-01-10T12:15:00.000Z",
};
