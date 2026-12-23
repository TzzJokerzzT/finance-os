import type {
	Category,
	CategoryListData,
	CategoryTreeNode,
	ReverseTransactionData,
	Transaction,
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
