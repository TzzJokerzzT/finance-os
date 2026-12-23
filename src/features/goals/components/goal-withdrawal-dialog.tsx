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
import { parseIntegerInput } from "@/src/features/accounts/utils/account-schema";
import type { Account } from "@/src/features/accounts/utils/types";

import { useCreateGoalWithdrawal } from "../hooks/use-create-goal-withdrawal";
import { DEFAULT_GOAL_WITHDRAWAL_FORM_VALUES } from "../utils/constants";
import { toGoalApiError } from "../utils/goal-api-errors";
import { toCreateGoalWithdrawalPayload } from "../utils/goal-payload";
import { goalWithdrawalSchema } from "../utils/goal-schema";
import type {
	GoalApiError,
	GoalWithdrawalFormValues,
	SavingsGoalView,
} from "../utils/types";

const WITHDRAWAL_NOTICE =
	"Retirar un aporte revierte la asignación en el movimiento correspondiente; el acumulado de la meta se reduce.";
const WITHDRAWAL_ERROR_FALLBACK = "No pudimos registrar el retiro.";
const WITHDRAWAL_EXCEEDS_MESSAGE =
	"El retiro no puede superar el monto acumulado de la meta.";

const WITHDRAWAL_FORM_FIELDS = [
	"amount",
	"destinationAccountId",
	"occurredAt",
	"notes",
] as const;

function createIdempotencyKey(): string {
	if (
		typeof crypto !== "undefined" &&
		typeof crypto.randomUUID === "function"
	) {
		return crypto.randomUUID();
	}

	return `withdrawal-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Clave de idempotencia pendiente por meta y payload: se guarda en
 * `sessionStorage` y cambia si cambia el monto, la cuenta, la fecha o las notas.
 */
const PENDING_WITHDRAWAL_PREFIX = "financeos.goals.withdrawal.pending:";
export const WITHDRAWAL_PENDING_KEY_TTL_MS = 10 * 60 * 1000;
const pendingWithdrawalKeys = new Map<string, PendingEntry>();

interface PendingEntry {
	key: string;
	expiresAt: number;
}

function withdrawalKeyScope(
	goalId: string,
	values: GoalWithdrawalFormValues,
): string {
	const payload = toCreateGoalWithdrawalPayload({
		...values,
		idempotencyKey: "",
	});

	return `${goalId}:${JSON.stringify([
		payload.amount,
		payload.occurredAt,
		payload.destinationAccountId ?? "",
		payload.notes ?? "",
	])}`;
}

function readPendingWithdrawalEntry(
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

function writePendingWithdrawalEntry(
	storageKey: string,
	entry: PendingEntry,
): void {
	try {
		window.sessionStorage.setItem(storageKey, JSON.stringify(entry));
	} catch {
		// Sin almacenamiento la clave vive solo en memoria.
	}
}

function getPendingWithdrawalKey(scope: string): string {
	const storageKey = `${PENDING_WITHDRAWAL_PREFIX}${scope}`;
	const now = Date.now();
	const inMemory = pendingWithdrawalKeys.get(scope);
	const valid = inMemory && inMemory.expiresAt > now ? inMemory.key : null;
	const key =
		valid ??
		readPendingWithdrawalEntry(storageKey, now) ??
		createIdempotencyKey();
	const entry: PendingEntry = {
		key,
		expiresAt: now + WITHDRAWAL_PENDING_KEY_TTL_MS,
	};

	pendingWithdrawalKeys.set(scope, entry);
	writePendingWithdrawalEntry(storageKey, entry);

	return key;
}

/** Limpia todas las claves pendientes de la meta, no solo el payload enviado. */
function clearPendingWithdrawalKeysForGoal(goalId: string): void {
	const memoryPrefix = `${goalId}:`;
	const storagePrefix = `${PENDING_WITHDRAWAL_PREFIX}${memoryPrefix}`;

	for (const scope of [...pendingWithdrawalKeys.keys()]) {
		if (scope.startsWith(memoryPrefix)) {
			pendingWithdrawalKeys.delete(scope);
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

export interface GoalWithdrawalDialogProps {
	goal: SavingsGoalView;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSaved?: () => void;
}

type GoalWithdrawalFormInput = InferInput<typeof goalWithdrawalSchema>;

interface GoalWithdrawalDialogContentProps
	extends Omit<GoalWithdrawalDialogProps, "open"> {
	onBusyChange?: (busy: boolean) => void;
}

function GoalWithdrawalDialogContent({
	goal,
	onOpenChange,
	onSaved,
	onBusyChange,
}: GoalWithdrawalDialogContentProps) {
	const [defaultValues] = useState<GoalWithdrawalFormValues>(() => ({
		...DEFAULT_GOAL_WITHDRAWAL_FORM_VALUES,
		occurredAt: todayDateOnly(),
	}));
	const { control, handleSubmit, watch, setError, clearErrors } = useForm<
		GoalWithdrawalFormInput,
		unknown,
		GoalWithdrawalFormValues
	>({
		resolver: valibotResolver(goalWithdrawalSchema),
		criteriaMode: "all",
		defaultValues,
	});

	const registerWithdrawal = useCreateGoalWithdrawal();
	const isBusy = registerWithdrawal.isPending;
	const accountsQuery = useAccounts({ includeInactive: false, limit: 100 });

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const accountOptions = useMemo(() => {
		const items = accountsQuery.data?.items ?? [];

		return items
			.filter((account) => account.isActive && account.nature === "ASSET")
			.map((account) => ({
				id: account.id,
				label: accountOptionLabel(account),
			}));
	}, [accountsQuery.data]);

	const watchedAmount = parseIntegerInput(watch("amount") ?? "");
	const parsedAmount =
		watchedAmount !== null && watchedAmount > 0 ? watchedAmount : 0;
	const previewAccumulated = Math.max(goal.accumulatedAmount - parsedAmount, 0);

	const applyServerError = (error: unknown) => {
		const apiError = normalizeGoalError(error);
		const extraMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (!message) {
				continue;
			}

			if ((WITHDRAWAL_FORM_FIELDS as readonly string[]).includes(field)) {
				setError(field as FieldPath<GoalWithdrawalFormInput>, {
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
			showToast(WITHDRAWAL_ERROR_FALLBACK, "error");
		}
	};

	const onSubmit = (values: GoalWithdrawalFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		const amount = parseIntegerInput(values.amount);

		if (amount !== null && amount > goal.accumulatedAmount) {
			setError("amount", {
				type: "validate",
				message: WITHDRAWAL_EXCEEDS_MESSAGE,
			});
			return;
		}

		const keyScope = withdrawalKeyScope(goal.id, values);
		const idempotencyKey = getPendingWithdrawalKey(keyScope);

		registerWithdrawal.mutate(
			{
				id: goal.id,
				payload: toCreateGoalWithdrawalPayload({
					...values,
					idempotencyKey,
				}),
			},
			{
				onSuccess: () => {
					clearPendingWithdrawalKeysForGoal(goal.id);
					showToast("Retiro registrado correctamente", "success");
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
						<Modal.Heading>Registrar retiro</Modal.Heading>
					</Modal.Header>

					<Modal.Body className="flex flex-col gap-s-4">
						<Controller
							control={control}
							name="amount"
							render={({ field, fieldState }) => (
								<TextField
									label="Monto del retiro"
									name={field.name}
									inputMode="numeric"
									placeholder="0"
									hint={`Acumulado disponible: ${formatCop(goal.accumulatedAmount)}.`}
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
							name="destinationAccountId"
							render={({ field, fieldState }) => (
								<Select
									label="Cuenta destino"
									name={field.name}
									placeholder="Opcional: elige una cuenta destino"
									options={accountOptions}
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

						<div className="flex flex-wrap items-center justify-between gap-s-2 rounded-card border border-border bg-surface-2 p-s-4">
							<p className="text-small text-text-2">
								Acumulado después del retiro
							</p>
							<output
								aria-label="Acumulado después del retiro"
								className="num text-card font-semibold text-text-1"
							>
								{formatCop(previewAccumulated)}
							</output>
						</div>

						<p className="text-small text-text-2">{WITHDRAWAL_NOTICE}</p>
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
							Registrar retiro
						</Button>
					</Modal.Footer>
				</form>
			</Modal.Dialog>
		</Modal.Container>
	);
}

/**
 * Formulario «Registrar retiro» (S4, S5): retira un monto del acumulado de la
 * meta, con cuenta destino opcional y validación en cliente del máximo
 * acumulado, antes de crear la transacción inversa.
 */
export function GoalWithdrawalDialog({
	goal,
	open,
	onOpenChange,
	onSaved,
}: GoalWithdrawalDialogProps) {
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
				<GoalWithdrawalDialogContent
					key={goal.id}
					goal={goal}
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
