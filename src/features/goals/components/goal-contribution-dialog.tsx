"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import type { FieldPath } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import { Button, formatCop, Select, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { useAccounts } from "@/src/features/accounts/hooks/use-accounts";
import type { Account } from "@/src/features/accounts/utils/types";

import { useCreateGoalContribution } from "../hooks/use-create-goal-contribution";
import { DEFAULT_GOAL_CONTRIBUTION_FORM_VALUES } from "../utils/constants";
import { toGoalApiError } from "../utils/goal-api-errors";
import { toCreateGoalContributionPayload } from "../utils/goal-payload";
import { goalContributionSchema } from "../utils/goal-schema";
import type {
	GoalApiError,
	GoalContributionFormValues,
	SavingsGoalView,
} from "../utils/types";

const CONTRIBUTION_NOTICE =
	"El aporte se registra como transferencia desde la cuenta origen hacia la cuenta de la meta. No se cuenta dos veces.";
const CONTRIBUTION_ERROR_FALLBACK = "No pudimos registrar el aporte.";

const CONTRIBUTION_FORM_FIELDS = [
	"accountId",
	"amount",
	"occurredAt",
	"notes",
	"transactionId",
] as const;

function createIdempotencyKey(): string {
	if (
		typeof crypto !== "undefined" &&
		typeof crypto.randomUUID === "function"
	) {
		return crypto.randomUUID();
	}

	return `contribution-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Clave de idempotencia pendiente por meta y payload: se guarda en
 * `sessionStorage` y cambia si cambia el monto, la cuenta, la fecha o las notas.
 */
const PENDING_CONTRIBUTION_PREFIX = "financeos.goals.contribution.pending:";
export const CONTRIBUTION_PENDING_KEY_TTL_MS = 10 * 60 * 1000;
const pendingContributionKeys = new Map<string, PendingEntry>();

interface PendingEntry {
	key: string;
	expiresAt: number;
}

function contributionKeyScope(
	goalId: string,
	values: GoalContributionFormValues,
): string {
	const payload = toCreateGoalContributionPayload({
		...values,
		idempotencyKey: "",
	});

	return `${goalId}:${JSON.stringify([
		payload.amount,
		payload.occurredAt,
		payload.sourceAccountId ?? "",
		payload.transactionId ?? "",
		payload.notes ?? "",
	])}`;
}

function readPendingContributionEntry(
	storageKey: string,
	now: number,
): string | null {
	try {
		const raw = window.sessionStorage.getItem(storageKey);

		if (!raw) {
			return null;
		}

		const parsed = JSON.parse(raw) as Partial<PendingEntry>;

		if (
			typeof parsed.key !== "string" ||
			typeof parsed.expiresAt !== "number" ||
			parsed.expiresAt <= now
		) {
			window.sessionStorage.removeItem(storageKey);

			return null;
		}

		return parsed.key;
	} catch {
		return null;
	}
}

function writePendingContributionEntry(
	storageKey: string,
	entry: PendingEntry,
): void {
	try {
		window.sessionStorage.setItem(storageKey, JSON.stringify(entry));
	} catch {
		// Sin almacenamiento la clave vive solo en memoria.
	}
}

function getPendingContributionKey(scope: string): string {
	const storageKey = `${PENDING_CONTRIBUTION_PREFIX}${scope}`;
	const now = Date.now();
	const inMemory = pendingContributionKeys.get(scope);
	const valid = inMemory && inMemory.expiresAt > now ? inMemory.key : null;
	const key =
		valid ??
		readPendingContributionEntry(storageKey, now) ??
		createIdempotencyKey();
	const entry: PendingEntry = {
		key,
		expiresAt: now + CONTRIBUTION_PENDING_KEY_TTL_MS,
	};

	pendingContributionKeys.set(scope, entry);
	writePendingContributionEntry(storageKey, entry);

	return key;
}

/** Limpia todas las claves pendientes de la meta, no solo el payload enviado. */
function clearPendingContributionKeysForGoal(goalId: string): void {
	const memoryPrefix = `${goalId}:`;
	const storagePrefix = `${PENDING_CONTRIBUTION_PREFIX}${memoryPrefix}`;

	for (const scope of [...pendingContributionKeys.keys()]) {
		if (scope.startsWith(memoryPrefix)) {
			pendingContributionKeys.delete(scope);
		}
	}

	try {
		const stale: string[] = [];

		for (let index = 0; index < window.sessionStorage.length; index += 1) {
			const storedKey = window.sessionStorage.key(index);

			if (storedKey?.startsWith(storagePrefix)) {
				stale.push(storedKey);
			}
		}

		for (const storedKey of stale) {
			window.sessionStorage.removeItem(storedKey);
		}
	} catch {
		// Sin almacenamiento no hay nada que limpiar.
	}
}

function todayDateOnly(): string {
	const now = new Date();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");

	return `${now.getFullYear()}-${month}-${day}`;
}

function accountOptionLabel(account: Account): string {
	return [account.institution, account.name, formatCop(account.currentBalance)]
		.filter((part): part is string => Boolean(part?.trim()))
		.join(" · ");
}

function isMappedGoalError(error: unknown): error is GoalApiError {
	if (typeof error !== "object" || error === null) {
		return false;
	}

	const candidate = error as Partial<GoalApiError>;

	return (
		typeof candidate.fieldErrors === "object" && candidate.fieldErrors !== null
	);
}

function normalizeGoalError(error: unknown): GoalApiError {
	return isMappedGoalError(error) ? error : toGoalApiError(error);
}

export interface GoalContributionDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	goals: SavingsGoalView[];
	defaultGoalId?: string;
	onSaved?: () => void;
}

type GoalContributionFormInput = InferInput<typeof goalContributionSchema>;

interface GoalContributionDialogContentProps
	extends Omit<GoalContributionDialogProps, "open"> {
	onBusyChange?: (busy: boolean) => void;
}

function GoalContributionDialogContent({
	defaultGoalId,
	goals,
	onOpenChange,
	onSaved,
	onBusyChange,
}: GoalContributionDialogContentProps) {
	const activeGoals = useMemo(
		() => goals.filter((goal) => goal.status === "ACTIVE"),
		[goals],
	);
	const [goalId, setGoalId] = useState(() => {
		const candidate = defaultGoalId ?? "";

		return activeGoals.some((goal) => goal.id === candidate) ? candidate : "";
	});
	const [goalError, setGoalError] = useState<string | undefined>();
	const [defaultValues] = useState<GoalContributionFormValues>(() => ({
		...DEFAULT_GOAL_CONTRIBUTION_FORM_VALUES,
		occurredAt: todayDateOnly(),
	}));
	const { control, handleSubmit, watch, setError, clearErrors } = useForm<
		GoalContributionFormInput,
		unknown,
		GoalContributionFormValues
	>({
		resolver: valibotResolver(goalContributionSchema),
		criteriaMode: "all",
		defaultValues,
	});

	const registerContribution = useCreateGoalContribution();
	const isBusy = registerContribution.isPending;
	const accountsQuery = useAccounts({ includeInactive: false, limit: 100 });

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const goalOptions = useMemo(
		() => activeGoals.map((goal) => ({ id: goal.id, label: goal.name })),
		[activeGoals],
	);

	const accountOptions = useMemo(() => {
		const items = accountsQuery.data?.items ?? [];

		return items
			.filter((account) => account.isActive && account.nature === "ASSET")
			.map((account) => ({
				id: account.id,
				label: accountOptionLabel(account),
			}));
	}, [accountsQuery.data]);

	const selectedGoal = useMemo(
		() => goals.find((goal) => goal.id === goalId) ?? null,
		[goals, goalId],
	);
	const watchedAccountId = watch("accountId");
	const selectedAccount = useMemo(
		() =>
			(accountsQuery.data?.items ?? []).find(
				(account) => account.id === watchedAccountId,
			) ?? null,
		[accountsQuery.data, watchedAccountId],
	);
	const amountHint = `Saldo disponible: ${
		selectedAccount ? formatCop(selectedAccount.currentBalance) : "—"
	} · Restante de la meta: ${
		selectedGoal ? formatCop(selectedGoal.remainingAmount) : "—"
	}`;

	const applyServerError = (error: unknown) => {
		const apiError = normalizeGoalError(error);
		const extraMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (!message) {
				continue;
			}

			if ((CONTRIBUTION_FORM_FIELDS as readonly string[]).includes(field)) {
				setError(field as FieldPath<GoalContributionFormInput>, {
					type: "server",
					message,
				});
				continue;
			}

			extraMessages.push(message);
		}

		if (apiError.message) {
			showToast(apiError.message, "error");
		} else if (extraMessages.length > 0) {
			showToast(extraMessages.join(" "), "error");
		} else if (Object.keys(apiError.fieldErrors).length === 0) {
			showToast(CONTRIBUTION_ERROR_FALLBACK, "error");
		}
	};

	const onSubmit = (values: GoalContributionFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		if (!goalId) {
			setGoalError("Selecciona una meta.");
			return;
		}

		setGoalError(undefined);

		const keyScope = contributionKeyScope(goalId, values);
		const idempotencyKey = getPendingContributionKey(keyScope);

		registerContribution.mutate(
			{
				id: goalId,
				payload: toCreateGoalContributionPayload({
					...values,
					idempotencyKey,
				}),
			},
			{
				onSuccess: () => {
					clearPendingContributionKeysForGoal(goalId);
					showToast("Aporte registrado correctamente", "success");
					onSaved?.();
					onOpenChange(false);
				},
				onError: applyServerError,
			},
		);
	};

	return (
		<Modal.Container placement="center">
			<Modal.Dialog className="sm:max-w-[560px]">
				<form
					noValidate
					aria-busy={isBusy}
					onSubmit={handleSubmit(onSubmit)}
					className="flex flex-col"
				>
					<Modal.Header>
						<Modal.Heading>Registrar aporte</Modal.Heading>
					</Modal.Header>

					<Modal.Body className="flex flex-col gap-s-4">
						<Select
							label="Meta"
							name="goalId"
							placeholder="Selecciona una meta"
							options={goalOptions}
							value={goalId}
							onValueChange={(value) => {
								if (typeof value === "string") {
									setGoalId(value);
									setGoalError(undefined);
								}
							}}
							error={goalError}
							isDisabled={isBusy}
							isRequired
						/>

						<Controller
							control={control}
							name="accountId"
							render={({ field, fieldState }) => (
								<Select
									label="Cuenta origen"
									name={field.name}
									placeholder="Selecciona una cuenta"
									options={accountOptions}
									value={field.value ?? ""}
									onValueChange={(value) => {
										if (typeof value === "string") {
											field.onChange(value);
										}
									}}
									error={fieldState.error?.message}
									isDisabled={isBusy}
									isRequired
								/>
							)}
						/>

						<Controller
							control={control}
							name="amount"
							render={({ field, fieldState }) => (
								<TextField
									label="Monto del aporte"
									name={field.name}
									inputMode="numeric"
									placeholder="0"
									hint={amountHint}
									value={field.value ?? ""}
									onChange={field.onChange}
									error={fieldState.error?.message}
									isDisabled={isBusy}
									isRequired
								/>
							)}
						/>

						<Controller
							control={control}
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
									isRequired
								/>
							)}
						/>

						<Controller
							control={control}
							name="notes"
							render={({ field, fieldState }) => (
								<TextField
									label="Notas"
									name={field.name}
									placeholder="Opcional"
									value={field.value ?? ""}
									onChange={field.onChange}
									error={fieldState.error?.message}
									isDisabled={isBusy}
								/>
							)}
						/>

						<p className="text-small text-text-2">{CONTRIBUTION_NOTICE}</p>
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
							Registrar aporte
						</Button>
					</Modal.Footer>
				</form>
			</Modal.Dialog>
		</Modal.Container>
	);
}

/**
 * Formulario «Registrar aporte» (S2, S4, S5): elige meta activa, cuenta origen
 * ASSET activa, monto, fecha y notas; envía el aporte como transferencia con
 * una clave de idempotencia estable por meta.
 */
export function GoalContributionDialog({
	open,
	onOpenChange,
	goals,
	defaultGoalId,
	onSaved,
}: GoalContributionDialogProps) {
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
				<GoalContributionDialogContent
					defaultGoalId={defaultGoalId}
					goals={goals}
					onOpenChange={onOpenChange}
					onSaved={onSaved}
					onBusyChange={(busy) => {
						busyRef.current = busy;
					}}
				/>
			) : null}
		</Modal.Backdrop>
	);
}
