"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Tabs } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import type { FieldPath } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import {
	Button,
	formatCop,
	Money,
	Select,
	TextField,
} from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { useAccounts } from "@/src/features/accounts/hooks/use-accounts";
import { parseIntegerInput } from "@/src/features/accounts/utils/account-schema";
import { useWorkspaceTimezone } from "@/src/features/workspaces/hooks/use-workspace";
import { dateOnlyToStartOfDayInstant } from "@/src/utils/zoned-date";

import { useAdjustBalance } from "../hooks/use-adjust-balance";
import { useCategories } from "../hooks/use-categories";
import { useCreateTransaction } from "../hooks/use-create-transaction";
import { useCreditCardPayment } from "../hooks/use-credit-card-payment";
import { useCreditCardPurchase } from "../hooks/use-credit-card-purchase";
import { useTransactions } from "../hooks/use-transactions";
import { useUpdateDraftTransaction } from "../hooks/use-update-draft-transaction";
import {
	DEFAULT_ADJUSTMENT_FORM_VALUES,
	DEFAULT_CARD_PAYMENT_FORM_VALUES,
	DEFAULT_TRANSACTION_FORM_VALUES,
	TRANSACTION_TYPE_LABELS,
} from "../utils/constants";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import {
	toAdjustBalancePayload,
	toCreateCreditCardPaymentPayload,
	toCreateCreditCardPurchasePayload,
	toCreateTransactionPayload,
	toUpdateDraftPayload,
} from "../utils/transaction-payload";
import {
	adjustmentSchema,
	cardPaymentSchema,
	transactionSchema,
} from "../utils/transaction-schema";
import type {
	AdjustmentFormValues,
	CardPaymentFormValues,
	CategoryTreeNode,
	CreateTransactionType,
	Transaction,
	TransactionApiError,
	TransactionFormValues,
	UpdateDraftPayload,
} from "../utils/types";

/** Activa la advertencia de sobregiro en transferencias (S3). */
export const OVERDRAFT_WARNING_ENABLED = true;

export type MovementFormType =
	| "INCOME"
	| "EXPENSE"
	| "TRANSFER"
	| "ADJUSTMENT"
	| "CARD_PAYMENT";

export interface MovementFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	defaultType?: MovementFormType;
	draft?: Transaction | null;
	onSaved?: () => void;
}

const TAB_TYPES: readonly MovementFormType[] = [
	"INCOME",
	"EXPENSE",
	"TRANSFER",
	"ADJUSTMENT",
	"CARD_PAYMENT",
];

const TAB_LABELS: Record<MovementFormType, string> = {
	INCOME: TRANSACTION_TYPE_LABELS.INCOME,
	EXPENSE: TRANSACTION_TYPE_LABELS.EXPENSE,
	TRANSFER: TRANSACTION_TYPE_LABELS.TRANSFER,
	ADJUSTMENT: TRANSACTION_TYPE_LABELS.ADJUSTMENT,
	CARD_PAYMENT: "Pagar tarjeta",
};

const INCOME_HELP =
	"Un ingreso suma al saldo de la cuenta elegida y se registra en Salario o Freelance.";
const EXPENSE_HELP =
	"Un gasto resta del saldo de la cuenta de origen y consume el presupuesto de la categoría elegida.";
const TRANSFER_HELP =
	"Una transferencia genera un asiento débito en el destino y un crédito en el origen: no cambia los totales de ingreso ni de gasto.";
const ADJUSTMENT_HELP =
	"Un ajuste corrige un descuadre sin tocar ingresos ni gastos. Acepta signo menos (−) para reducciones.";
const CARD_PAYMENT_HELP =
	"Un pago de tarjeta transfiere dinero desde la cuenta de origen hacia la tarjeta: reduce la deuda y el saldo de la cuenta origen.";
const CREDIT_CARD_PURCHASE_HELP =
	"Compra con tarjeta de crédito: suma a la deuda de la tarjeta y consume el presupuesto de la categoría.";
const COMMON_AMOUNT_HELP =
	"El monto debe ser distinto de cero y admite separadores de miles; en gasto e ingreso se escribe en positivo. En una transferencia, origen y destino no pueden coincidir.";

const TRANSACTION_FORM_FIELDS = [
	"type",
	"accountId",
	"destinationAccountId",
	"categoryId",
	"amount",
	"occurredAt",
	"description",
	"notes",
] as const;

const ADJUSTMENT_FORM_FIELDS = [
	"accountId",
	"targetBalance",
	"reason",
	"occurredAt",
] as const;

const CARD_PAYMENT_FORM_FIELDS = [
	"cardId",
	"sourceAccountId",
	"amount",
	"occurredAt",
	"description",
	"notes",
] as const;

type TransactionFormInput = InferInput<typeof transactionSchema>;
type AdjustmentFormInput = InferInput<typeof adjustmentSchema>;
type CardPaymentFormInput = InferInput<typeof cardPaymentSchema>;

function todayDateOnly(): string {
	const now = new Date();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");

	return `${now.getFullYear()}-${month}-${day}`;
}

function resolveInitialType(
	defaultType?: MovementFormType,
	draft?: Transaction | null,
): MovementFormType {
	if (draft) {
		if (TAB_TYPES.includes(draft.type as MovementFormType)) {
			return draft.type as MovementFormType;
		}

		return "INCOME";
	}

	return defaultType ?? "INCOME";
}

function buildTransactionDefaults(
	initialType: MovementFormType,
	draft?: Transaction | null,
): TransactionFormValues {
	const transactionType: CreateTransactionType =
		initialType === "ADJUSTMENT" || initialType === "CARD_PAYMENT"
			? "INCOME"
			: initialType;

	if (draft && draft.type !== "ADJUSTMENT") {
		return {
			...DEFAULT_TRANSACTION_FORM_VALUES,
			type: transactionType,
			accountId: draft.accountId,
			destinationAccountId: draft.destinationAccountId ?? "",
			categoryId: draft.categoryId ?? "",
			amount: String(draft.amount),
			occurredAt: draft.occurredAt.slice(0, 10),
			description: draft.description,
			notes: draft.notes ?? "",
			tags: draft.tags,
			idempotencyKey: draft.idempotencyKey ?? "",
		};
	}

	return {
		...DEFAULT_TRANSACTION_FORM_VALUES,
		type: transactionType,
		occurredAt: todayDateOnly(),
	};
}

function buildCardPaymentDefaults(): CardPaymentFormValues {
	return {
		...DEFAULT_CARD_PAYMENT_FORM_VALUES,
		occurredAt: todayDateOnly(),
	};
}

function buildAdjustmentDefaults(
	draft?: Transaction | null,
): AdjustmentFormValues {
	if (draft && draft.type === "ADJUSTMENT") {
		return {
			...DEFAULT_ADJUSTMENT_FORM_VALUES,
			accountId: draft.accountId,
			targetBalance: String(draft.amount),
			reason: draft.reason ?? draft.description,
			occurredAt: draft.occurredAt.slice(0, 10),
		};
	}

	return { ...DEFAULT_ADJUSTMENT_FORM_VALUES, occurredAt: "" };
}

function flattenCategoryOptions(
	tree: CategoryTreeNode[],
	depth = 0,
): Array<{ id: string; label: string }> {
	const options: Array<{ id: string; label: string }> = [];

	for (const node of tree) {
		const prefix = depth === 0 ? "" : `${"\u00A0\u00A0".repeat(depth)}↳ `;
		options.push({ id: node.id, label: `${prefix}${node.name}` });
		options.push(...flattenCategoryOptions(node.children ?? [], depth + 1));
	}

	return options;
}

function isMappedApiError(error: unknown): error is TransactionApiError {
	if (typeof error !== "object" || error === null) {
		return false;
	}

	const candidate = error as Partial<TransactionApiError>;

	return (
		typeof candidate.fieldErrors === "object" && candidate.fieldErrors !== null
	);
}

function normalizeApiError(error: unknown): TransactionApiError {
	return isMappedApiError(error) ? error : toTransactionApiError(error);
}

function asAccountOptions(accounts: Array<{ id: string; name: string }>) {
	return accounts.map((account) => ({
		id: account.id,
		label: account.name,
	}));
}

interface MovementFormDialogContentProps
	extends Omit<MovementFormDialogProps, "open"> {
	onBusyChange?: (busy: boolean) => void;
}

function MovementFormDialogContent({
	onOpenChange,
	defaultType,
	draft,
	onSaved,
	onBusyChange,
}: MovementFormDialogContentProps) {
	const [initialType] = useState(() => resolveInitialType(defaultType, draft));
	const [activeType, setActiveType] = useState<MovementFormType>(initialType);
	const [transactionDefaults] = useState(() =>
		buildTransactionDefaults(initialType, draft),
	);
	const [cardPaymentDefaults] = useState(() => buildCardPaymentDefaults());
	const [adjustmentDefaults] = useState(() => buildAdjustmentDefaults(draft));

	const transactionForm = useForm<
		TransactionFormInput,
		unknown,
		TransactionFormValues
	>({
		resolver: valibotResolver(transactionSchema),
		criteriaMode: "all",
		defaultValues: transactionDefaults,
	});

	const cardPaymentForm = useForm<
		CardPaymentFormInput,
		unknown,
		CardPaymentFormValues
	>({
		resolver: valibotResolver(cardPaymentSchema),
		criteriaMode: "all",
		defaultValues: cardPaymentDefaults,
	});

	const adjustmentForm = useForm<
		AdjustmentFormInput,
		unknown,
		AdjustmentFormValues
	>({
		resolver: valibotResolver(adjustmentSchema),
		criteriaMode: "all",
		defaultValues: adjustmentDefaults,
	});

	const accountsQuery = useAccounts({ includeInactive: false, limit: 100 });
	const categoryType = activeType === "INCOME" ? "INCOME" : "EXPENSE";
	const categoriesQuery = useCategories({ type: categoryType });
	const recentExpenseQuery = useTransactions({ type: "EXPENSE", limit: 100 });

	const createTransaction = useCreateTransaction();
	const updateDraftTransaction = useUpdateDraftTransaction();
	const purchaseCard = useCreditCardPurchase();
	const payCard = useCreditCardPayment();
	const timeZone = useWorkspaceTimezone();
	const adjustBalance = useAdjustBalance();
	const isBusy =
		createTransaction.isPending ||
		updateDraftTransaction.isPending ||
		purchaseCard.isPending ||
		payCard.isPending ||
		adjustBalance.isPending;

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const activeAccounts = useMemo(
		() =>
			(accountsQuery.data?.items ?? []).filter((account) => account.isActive),
		[accountsQuery.data],
	);
	const transferAccounts = useMemo(
		() => activeAccounts.filter((account) => account.type !== "CREDIT_CARD"),
		[activeAccounts],
	);
	const creditCardAccounts = useMemo(
		() => activeAccounts.filter((account) => account.type === "CREDIT_CARD"),
		[activeAccounts],
	);
	const activeAccountOptions = useMemo(
		() => asAccountOptions(activeAccounts),
		[activeAccounts],
	);
	const transferAccountOptions = useMemo(
		() => asAccountOptions(transferAccounts),
		[transferAccounts],
	);
	const creditCardOptions = useMemo(
		() => asAccountOptions(creditCardAccounts),
		[creditCardAccounts],
	);

	const expenseTree = useMemo(
		() =>
			categoryType === "EXPENSE" ? (categoriesQuery.data?.tree ?? []) : [],
		[categoryType, categoriesQuery.data],
	);
	const incomeTree = useMemo(
		() => (categoryType === "INCOME" ? (categoriesQuery.data?.tree ?? []) : []),
		[categoryType, categoriesQuery.data],
	);
	const expenseCategoryOptions = useMemo(
		() => flattenCategoryOptions(expenseTree),
		[expenseTree],
	);
	const incomeCategoryOptions = useMemo(
		() => flattenCategoryOptions(incomeTree),
		[incomeTree],
	);

	const frequentCategories = useMemo(() => {
		const counts = new Map<string, number>();

		for (const transaction of recentExpenseQuery.data?.items ?? []) {
			if (transaction.categoryId) {
				counts.set(
					transaction.categoryId,
					(counts.get(transaction.categoryId) ?? 0) + 1,
				);
			}
		}

		const names = new Map(
			(categoriesQuery.data?.items ?? []).map((category) => [
				category.id,
				category.name,
			]),
		);

		return [...counts.entries()]
			.sort(
				(left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
			)
			.slice(0, 4)
			.flatMap(([id, count]) => {
				const name = names.get(id);

				return name ? [{ id, name, count }] : [];
			});
	}, [recentExpenseQuery.data, categoriesQuery.data]);

	const transactionValues = transactionForm.watch();
	const cardPaymentValues = cardPaymentForm.watch();
	const adjustmentValues = adjustmentForm.watch();

	const selectedCard =
		creditCardAccounts.find(
			(account) => account.id === cardPaymentValues.cardId,
		) ?? null;
	const cardPaymentSourceAccounts = useMemo(
		() =>
			transferAccounts.filter(
				(account) =>
					!selectedCard || account.currency === selectedCard.currency,
			),
		[transferAccounts, selectedCard],
	);
	const cardPaymentSourceOptions = useMemo(
		() => asAccountOptions(cardPaymentSourceAccounts),
		[cardPaymentSourceAccounts],
	);

	const originAccount =
		activeAccounts.find(
			(account) => account.id === transactionValues.accountId,
		) ?? null;
	const transactionAmount = parseIntegerInput(transactionValues.amount ?? "");
	const showOverdraftWarning =
		OVERDRAFT_WARNING_ENABLED &&
		activeType === "TRANSFER" &&
		originAccount !== null &&
		transactionAmount !== null &&
		transactionAmount > originAccount.currentBalance;

	const adjustmentAccount =
		activeAccounts.find(
			(account) => account.id === adjustmentValues.accountId,
		) ?? null;
	const adjustmentTarget = parseIntegerInput(
		adjustmentValues.targetBalance ?? "",
	);
	const adjustmentDelta =
		adjustmentAccount && adjustmentTarget !== null
			? adjustmentTarget - adjustmentAccount.currentBalance
			: null;

	const handleTypeChange = (key: string | number) => {
		if (draft) {
			return;
		}

		const nextType = String(key);

		if (!TAB_TYPES.includes(nextType as MovementFormType)) {
			return;
		}

		setActiveType(nextType as MovementFormType);

		if (nextType === "ADJUSTMENT") {
			adjustmentForm.clearErrors();
			return;
		}

		if (nextType === "CARD_PAYMENT") {
			cardPaymentForm.clearErrors();
			return;
		}

		transactionForm.setValue("type", nextType as CreateTransactionType);
		transactionForm.clearErrors();
	};

	const selectFrequentCategory = (categoryId: string) => {
		transactionForm.setValue("categoryId", categoryId, {
			shouldValidate: true,
			shouldDirty: true,
		});
		transactionForm.clearErrors("categoryId");
	};

	const showServerError = (
		error: unknown,
		fallback: string,
		kind: "transaction" | "adjustment" | "card-payment",
	) => {
		const apiError = normalizeApiError(error);
		const unknownMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (
				kind === "adjustment" &&
				ADJUSTMENT_FORM_FIELDS.includes(
					field as (typeof ADJUSTMENT_FORM_FIELDS)[number],
				)
			) {
				adjustmentForm.setError(field as FieldPath<AdjustmentFormInput>, {
					type: "server",
					message,
				});
				continue;
			}

			if (
				kind === "card-payment" &&
				CARD_PAYMENT_FORM_FIELDS.includes(
					field as (typeof CARD_PAYMENT_FORM_FIELDS)[number],
				)
			) {
				cardPaymentForm.setError(field as FieldPath<CardPaymentFormInput>, {
					type: "server",
					message,
				});
				continue;
			}

			if (
				kind === "transaction" &&
				TRANSACTION_FORM_FIELDS.includes(
					field as (typeof TRANSACTION_FORM_FIELDS)[number],
				)
			) {
				transactionForm.setError(field as FieldPath<TransactionFormInput>, {
					type: "server",
					message,
				});
				continue;
			}

			if (message) {
				unknownMessages.push(message);
			}
		}

		if (apiError.message) {
			showToast(apiError.message, "error");
		} else if (unknownMessages.length > 0) {
			showToast(unknownMessages.join(" "), "error");
		} else if (Object.keys(apiError.fieldErrors).length === 0) {
			showToast(fallback, "error");
		}
	};

	const onTransactionSubmit = (values: TransactionFormValues) => {
		if (isBusy) {
			return;
		}

		const nextType: CreateTransactionType =
			activeType === "ADJUSTMENT" || activeType === "CARD_PAYMENT"
				? "INCOME"
				: activeType;
		const normalizedValues: TransactionFormValues = {
			...values,
			type: nextType,
		};

		if (draft) {
			updateDraftTransaction.mutate(
				{
					id: draft.id,
					payload: toUpdateDraftPayload(normalizedValues, timeZone),
				},
				{
					onSuccess: () => {
						showToast("Cambios guardados correctamente", "success");
						onSaved?.();
						onOpenChange(false);
					},
					onError: (error) =>
						showServerError(
							error,
							"No pudimos guardar los cambios.",
							"transaction",
						),
				},
			);
			return;
		}

		const selectedAccount =
			activeAccounts.find((account) => account.id === values.accountId) ?? null;
		if (
			!draft &&
			nextType === "EXPENSE" &&
			selectedAccount?.type === "CREDIT_CARD"
		) {
			purchaseCard.mutate(
				{
					accountId: selectedAccount.id,
					payload: toCreateCreditCardPurchasePayload(
						normalizedValues,
						timeZone,
					),
				},
				{
					onSuccess: () => {
						showToast("Compra con tarjeta registrada correctamente", "success");
						onSaved?.();
						onOpenChange(false);
					},
					onError: (error) =>
						showServerError(
							error,
							"No pudimos registrar la compra con tarjeta.",
							"transaction",
						),
				},
			);
			return;
		}

		createTransaction.mutate(
			toCreateTransactionPayload(normalizedValues, timeZone),
			{
				onSuccess: () => {
					showToast("Movimiento creado correctamente", "success");
					onSaved?.();
					onOpenChange(false);
				},
				onError: (error) =>
					showServerError(
						error,
						"No pudimos crear el movimiento.",
						"transaction",
					),
			},
		);
	};

	const onAdjustmentSubmit = (values: AdjustmentFormValues) => {
		if (isBusy) {
			return;
		}

		if (draft) {
			const payload: UpdateDraftPayload = {
				accountId: values.accountId.trim(),
				amount: parseIntegerInput(values.targetBalance) ?? 0,
				description: values.reason.trim(),
			};

			const occurredAt = values.occurredAt.trim();
			const instant = occurredAt
				? dateOnlyToStartOfDayInstant(occurredAt, timeZone)
				: null;
			if (instant) {
				payload.occurredAt = instant;
			}

			updateDraftTransaction.mutate(
				{ id: draft.id, payload },
				{
					onSuccess: () => {
						showToast("Cambios guardados correctamente", "success");
						onSaved?.();
						onOpenChange(false);
					},
					onError: (error) =>
						showServerError(
							error,
							"No pudimos guardar los cambios.",
							"adjustment",
						),
				},
			);
			return;
		}

		adjustBalance.mutate(
			{
				accountId: values.accountId,
				payload: toAdjustBalancePayload(values, timeZone),
			},
			{
				onSuccess: () => {
					showToast("Ajuste registrado correctamente", "success");
					onSaved?.();
					onOpenChange(false);
				},
				onError: (error) =>
					showServerError(
						error,
						"No pudimos registrar el ajuste.",
						"adjustment",
					),
			},
		);
	};

	const onCardPaymentSubmit = (values: CardPaymentFormValues) => {
		if (isBusy) {
			return;
		}

		payCard.mutate(
			{
				accountId: values.cardId.trim(),
				payload: toCreateCreditCardPaymentPayload(values, timeZone),
			},
			{
				onSuccess: () => {
					showToast("Pago de tarjeta registrado correctamente", "success");
					onSaved?.();
					onOpenChange(false);
				},
				onError: (error) =>
					showServerError(
						error,
						"No pudimos registrar el pago de la tarjeta.",
						"card-payment",
					),
			},
		);
	};

	const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();

		if (activeType === "ADJUSTMENT") {
			void adjustmentForm.handleSubmit(onAdjustmentSubmit)(event);
			return;
		}

		if (activeType === "CARD_PAYMENT") {
			void cardPaymentForm.handleSubmit(onCardPaymentSubmit)(event);
			return;
		}

		void transactionForm.handleSubmit(onTransactionSubmit)(event);
	};

	const renderTransactionDetails = () => (
		<>
			<Controller
				control={transactionForm.control}
				name="amount"
				render={({ field, fieldState }) => (
					<TextField
						label="Monto"
						name={field.name}
						inputMode="numeric"
						placeholder="1.500.000"
						value={field.value ?? ""}
						onChange={field.onChange}
						error={fieldState.error?.message}
						isDisabled={isBusy}
					/>
				)}
			/>
			<Controller
				control={transactionForm.control}
				name="occurredAt"
				render={({ field, fieldState }) => (
					<TextField
						label="Fecha"
						name={field.name}
						placeholder="AAAA-MM-DD"
						hint="Formato AAAA-MM-DD."
						value={field.value ?? ""}
						onChange={field.onChange}
						error={fieldState.error?.message}
						isDisabled={isBusy}
					/>
				)}
			/>
			<Controller
				control={transactionForm.control}
				name="description"
				render={({ field, fieldState }) => (
					<TextField
						label="Descripción"
						name={field.name}
						placeholder="Compra de mercado"
						value={field.value ?? ""}
						onChange={field.onChange}
						error={fieldState.error?.message}
						isDisabled={isBusy}
					/>
				)}
			/>
			<Controller
				control={transactionForm.control}
				name="notes"
				render={({ field, fieldState }) => (
					<TextField
						label="Nota"
						name={field.name}
						placeholder="Opcional"
						hint="Opcional."
						value={field.value ?? ""}
						onChange={field.onChange}
						error={fieldState.error?.message}
						isDisabled={isBusy}
					/>
				)}
			/>

			{showOverdraftWarning && originAccount ? (
				<p
					role="alert"
					className="rounded-input border border-warning bg-warning/10 px-s-3 py-s-2 text-small text-warning-soft-foreground"
				>
					El monto supera el saldo disponible de la cuenta de origen (
					{formatCop(originAccount.currentBalance)}). Puedes continuar, pero la
					cuenta quedará en sobregiro.
				</p>
			) : null}

			<p className="text-micro text-text-3">{COMMON_AMOUNT_HELP}</p>
		</>
	);

	return (
		<Modal.Container placement="center">
			<Modal.Dialog className="sm:max-w-[640px]">
				<form
					noValidate
					aria-busy={isBusy}
					onSubmit={handleFormSubmit}
					className="flex min-h-0 max-h-[calc(100dvh-2rem)] flex-1 flex-col"
				>
					<Modal.Header>
						<Modal.Heading>
							{draft ? "Editar borrador" : "Nuevo movimiento"}
						</Modal.Heading>
					</Modal.Header>

					<Modal.Body className="flex min-h-0 flex-1 flex-col gap-s-4 overflow-y-auto">
						<Tabs
							className="w-full"
							selectedKey={activeType}
							onSelectionChange={(key) => handleTypeChange(key)}
						>
							<Tabs.ListContainer>
								<Tabs.List aria-label="Tipo de movimiento">
									{TAB_TYPES.map((type) => (
										<Tabs.Tab
											key={type}
											id={type}
											isDisabled={Boolean(draft) && activeType !== type}
										>
											{TAB_LABELS[type]}
											<Tabs.Indicator />
										</Tabs.Tab>
									))}
								</Tabs.List>
							</Tabs.ListContainer>

							<Tabs.Panel id="INCOME" className="flex flex-col gap-s-4 pt-s-4">
								<p className="text-small text-text-2">{INCOME_HELP}</p>
								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={transactionForm.control}
										name="accountId"
										render={({ field, fieldState }) => (
											<Select
												label="Cuenta"
												name={field.name}
												placeholder="Selecciona una cuenta"
												options={activeAccountOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
									<Controller
										control={transactionForm.control}
										name="categoryId"
										render={({ field, fieldState }) => (
											<Select
												label="Categoría"
												name={field.name}
												placeholder="Selecciona una categoría"
												options={incomeCategoryOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
								</div>
								<div className="grid gap-s-4 sm:grid-cols-2">
									{renderTransactionDetails()}
								</div>
							</Tabs.Panel>

							<Tabs.Panel id="EXPENSE" className="flex flex-col gap-s-4 pt-s-4">
								<p className="text-small text-text-2">{EXPENSE_HELP}</p>
								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={transactionForm.control}
										name="accountId"
										render={({ field, fieldState }) => (
											<Select
												label="Cuenta"
												name={field.name}
												placeholder="Selecciona una cuenta"
												options={activeAccountOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
									<Controller
										control={transactionForm.control}
										name="categoryId"
										render={({ field, fieldState }) => (
											<Select
												label="Categoría"
												name={field.name}
												placeholder="Selecciona una categoría"
												options={expenseCategoryOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
								</div>

								{originAccount?.type === "CREDIT_CARD" ? (
									<p className="rounded-input border border-border px-s-3 py-s-2 text-small text-text-2">
										{CREDIT_CARD_PURCHASE_HELP} Cupo disponible:{" "}
										{formatCop(originAccount.availableCredit ?? 0)}.
									</p>
								) : null}

								{frequentCategories.length > 0 ? (
									<div className="flex flex-col gap-s-2">
										<p className="text-micro text-text-2">
											Categorías frecuentes
										</p>
										<div className="flex flex-wrap gap-s-2">
											{frequentCategories.map((category) => (
												<Button
													key={category.id}
													type="button"
													tone="secondary"
													isDisabled={isBusy}
													onClick={() => selectFrequentCategory(category.id)}
												>
													{category.name}
												</Button>
											))}
										</div>
									</div>
								) : null}

								<div className="grid gap-s-4 sm:grid-cols-2">
									{renderTransactionDetails()}
								</div>
							</Tabs.Panel>

							<Tabs.Panel
								id="TRANSFER"
								className="flex flex-col gap-s-4 pt-s-4"
							>
								<p className="text-small text-text-2">{TRANSFER_HELP}</p>
								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={transactionForm.control}
										name="accountId"
										render={({ field, fieldState }) => (
											<Select
												label="Cuenta de origen"
												name={field.name}
												placeholder="Selecciona la cuenta de origen"
												options={transferAccountOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
									<Controller
										control={transactionForm.control}
										name="destinationAccountId"
										render={({ field, fieldState }) => (
											<Select
												label="Cuenta destino"
												name={field.name}
												placeholder="Selecciona la cuenta destino"
												options={transferAccountOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
								</div>
								<div className="grid gap-s-4 sm:grid-cols-2">
									{renderTransactionDetails()}
								</div>
							</Tabs.Panel>

							<Tabs.Panel
								id="CARD_PAYMENT"
								className="flex flex-col gap-s-4 pt-s-4"
							>
								<p className="text-small text-text-2">{CARD_PAYMENT_HELP}</p>
								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={cardPaymentForm.control}
										name="cardId"
										render={({ field, fieldState }) => (
											<Select
												label="Tarjeta de crédito"
												name={field.name}
												placeholder="Selecciona la tarjeta"
												options={creditCardOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
									<Controller
										control={cardPaymentForm.control}
										name="sourceAccountId"
										render={({ field, fieldState }) => (
											<Select
												label="Cuenta de origen"
												name={field.name}
												placeholder="Selecciona la cuenta de origen"
												options={cardPaymentSourceOptions}
												value={field.value ?? ""}
												onValueChange={(value) => {
													if (typeof value === "string") {
														field.onChange(value);
													}
												}}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
								</div>

								{creditCardAccounts.length === 0 ? (
									<p className="text-small text-text-2">
										No tienes tarjetas de crédito activas.
									</p>
								) : null}

								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={cardPaymentForm.control}
										name="amount"
										render={({ field, fieldState }) => (
											<TextField
												label="Monto"
												name={field.name}
												inputMode="numeric"
												placeholder="0"
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
									<Controller
										control={cardPaymentForm.control}
										name="occurredAt"
										render={({ field, fieldState }) => (
											<TextField
												label="Fecha"
												name={field.name}
												placeholder="AAAA-MM-DD"
												hint="Formato AAAA-MM-DD."
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
									<Controller
										control={cardPaymentForm.control}
										name="description"
										render={({ field, fieldState }) => (
											<TextField
												label="Descripción"
												name={field.name}
												placeholder="Pago de tarjeta"
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
									<Controller
										control={cardPaymentForm.control}
										name="notes"
										render={({ field, fieldState }) => (
											<TextField
												label="Nota"
												name={field.name}
												placeholder="Opcional"
												hint="Opcional."
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
								</div>
							</Tabs.Panel>

							<Tabs.Panel
								id="ADJUSTMENT"
								className="flex flex-col gap-s-4 pt-s-4"
							>
								<p className="text-small text-text-2">{ADJUSTMENT_HELP}</p>
								<Controller
									control={adjustmentForm.control}
									name="accountId"
									render={({ field, fieldState }) => (
										<Select
											label="Cuenta"
											name={field.name}
											placeholder="Selecciona una cuenta"
											options={activeAccountOptions}
											value={field.value ?? ""}
											onValueChange={(value) => {
												if (typeof value === "string") {
													field.onChange(value);
												}
											}}
											error={fieldState.error?.message}
											isDisabled={isBusy}
										/>
									)}
								/>

								<div className="grid gap-s-4 sm:grid-cols-2">
									<div className="flex flex-col gap-s-1">
										<span className="text-micro text-text-2">Saldo actual</span>
										<p className="text-body text-text-1">
											{adjustmentAccount ? (
												<Money value={adjustmentAccount.currentBalance} />
											) : (
												<span className="text-text-3">
													Selecciona una cuenta
												</span>
											)}
										</p>
									</div>
									<Controller
										control={adjustmentForm.control}
										name="targetBalance"
										render={({ field, fieldState }) => (
											<TextField
												label="Saldo objetivo"
												name={field.name}
												inputMode="numeric"
												placeholder="0"
												hint="Entero en pesos; acepta signo menos (−) para reducciones."
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
								</div>

								<Controller
									control={adjustmentForm.control}
									name="reason"
									render={({ field, fieldState }) => (
										<TextField
											label="Motivo"
											name={field.name}
											placeholder="Corrección de saldo"
											hint="Mínimo 2 caracteres."
											value={field.value ?? ""}
											onChange={field.onChange}
											error={fieldState.error?.message}
											isDisabled={isBusy}
										/>
									)}
								/>

								<Controller
									control={adjustmentForm.control}
									name="occurredAt"
									render={({ field, fieldState }) => (
										<TextField
											label="Fecha"
											name={field.name}
											placeholder="AAAA-MM-DD"
											hint="Opcional. Formato AAAA-MM-DD."
											value={field.value ?? ""}
											onChange={field.onChange}
											error={fieldState.error?.message}
											isDisabled={isBusy}
										/>
									)}
								/>

								{adjustmentDelta !== null ? (
									<div className="flex items-center justify-between gap-s-2 rounded-input border border-border px-s-3 py-s-2">
										<span className="text-small text-text-2">
											Impacto del ajuste
										</span>
										<Money value={adjustmentDelta} showSign tone="auto" />
									</div>
								) : null}
							</Tabs.Panel>
						</Tabs>
					</Modal.Body>

					<Modal.Footer>
						<Button
							type="button"
							tone="secondary"
							onClick={() => onOpenChange(false)}
							isDisabled={isBusy}
						>
							Cancelar
						</Button>
						<Button type="submit" isLoading={isBusy} isDisabled={isBusy}>
							Guardar movimiento
						</Button>
					</Modal.Footer>
				</form>
			</Modal.Dialog>
		</Modal.Container>
	);
}

/**
 * Diálogo de alta y edición de movimientos (S1-S4, S9).
 *
 * Expone pestañas para ingreso, gasto, transferencia y ajuste de saldo. En
 * edición de borrador el tipo queda fijo y el envío usa `PATCH`; en alta usa
 * `POST /api/v1/transactions` o `POST /api/v1/accounts/{id}/adjust`.
 */
export function MovementFormDialog({
	open,
	onOpenChange,
	defaultType,
	draft,
	onSaved,
}: MovementFormDialogProps) {
	const busyRef = useRef(false);

	const handleBackdropOpenChange = (next: boolean) => {
		if (!next && busyRef.current) {
			return;
		}

		onOpenChange(next);
	};

	return (
		<Modal.Backdrop isOpen={open} onOpenChange={handleBackdropOpenChange}>
			{open ? (
				<MovementFormDialogContent
					key={draft?.id ?? defaultType ?? "create"}
					onOpenChange={onOpenChange}
					defaultType={defaultType}
					draft={draft}
					onSaved={onSaved}
					onBusyChange={(busy) => {
						busyRef.current = busy;
					}}
				/>
			) : null}
		</Modal.Backdrop>
	);
}
