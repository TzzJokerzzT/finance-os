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
import { useWorkspaceTimezone } from "@/src/features/workspaces/hooks/use-workspace";

import { useRegisterDebtPayment } from "../hooks/use-register-debt-payment";
import { DEFAULT_DEBT_PAYMENT_FORM_VALUES } from "../utils/constants";
import { toDebtApiError } from "../utils/debt-api-errors";
import { toRegisterDebtPaymentPayload } from "../utils/debt-payload";
import {
	computeDebtPaymentTotal,
	debtPaymentSchema,
} from "../utils/debt-schema";
import type {
	DebtApiError,
	DebtPaymentFormValues,
	DebtView,
} from "../utils/types";

const PAYMENT_NOTICE =
	"El capital reduce el saldo del crédito y no se registra como gasto; el interés y el seguro sí cuentan como gasto del mes.";
const PAYMENT_ERROR_FALLBACK = "No pudimos registrar el pago.";

const PAYMENT_FORM_FIELDS = [
	"sourceAccountId",
	"principalAmount",
	"interestAmount",
	"insuranceAmount",
	"feesAmount",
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

	return `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Clave de idempotencia pendiente por deuda. Vive fuera del diálogo para
 * reutilizarla si el usuario cierra tras un fallo ambiguo y reabre el pago.
 */
const pendingPaymentKeys = new Map<string, string>();

function getPendingPaymentKey(debtId: string): string {
	const existing = pendingPaymentKeys.get(debtId);

	if (existing) {
		return existing;
	}

	const created = createIdempotencyKey();
	pendingPaymentKeys.set(debtId, created);

	return created;
}

function todayDateOnly(): string {
	const now = new Date();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");

	return `${now.getFullYear()}-${month}-${day}`;
}

function isMappedDebtError(error: unknown): error is DebtApiError {
	if (typeof error !== "object" || error === null) {
		return false;
	}

	const candidate = error as Partial<DebtApiError>;

	return (
		typeof candidate.fieldErrors === "object" && candidate.fieldErrors !== null
	);
}

function normalizeDebtError(error: unknown): DebtApiError {
	return isMappedDebtError(error) ? error : toDebtApiError(error);
}

export interface DebtPaymentDialogProps {
	debt: DebtView;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSaved?: () => void;
}

type DebtPaymentFormInput = InferInput<typeof debtPaymentSchema>;

interface DebtPaymentDialogContentProps
	extends Omit<DebtPaymentDialogProps, "open"> {
	onBusyChange?: (busy: boolean) => void;
}

function DebtPaymentDialogContent({
	debt,
	onOpenChange,
	onSaved,
	onBusyChange,
}: DebtPaymentDialogContentProps) {
	const [defaultValues] = useState<DebtPaymentFormValues>(() => ({
		...DEFAULT_DEBT_PAYMENT_FORM_VALUES,
		occurredAt: todayDateOnly(),
	}));
	const { control, handleSubmit, watch, setError, clearErrors } = useForm<
		DebtPaymentFormInput,
		unknown,
		DebtPaymentFormValues
	>({
		resolver: valibotResolver(debtPaymentSchema),
		criteriaMode: "all",
		defaultValues,
	});

	const registerPayment = useRegisterDebtPayment();
	const timeZone = useWorkspaceTimezone();
	const isBusy = registerPayment.isPending;
	const accountsQuery = useAccounts({ includeInactive: false, limit: 100 });

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const accountOptions = useMemo(() => {
		const items = accountsQuery.data?.items ?? [];

		return items
			.filter(
				(account) =>
					account.isActive &&
					account.nature === "ASSET" &&
					account.currency === debt.currency,
			)
			.map((account) => ({ id: account.id, label: account.name }));
	}, [accountsQuery.data, debt.currency]);

	const watchedValues = watch();
	const totalAmount = computeDebtPaymentTotal({
		principalAmount: watchedValues.principalAmount ?? "",
		interestAmount: watchedValues.interestAmount ?? "",
		insuranceAmount: watchedValues.insuranceAmount ?? "",
		feesAmount: watchedValues.feesAmount ?? "",
	});

	const parsedPrincipal = parseIntegerInput(
		watchedValues.principalAmount ?? "",
	);
	const principalForPreview =
		parsedPrincipal !== null && parsedPrincipal > 0 ? parsedPrincipal : 0;
	const previewBalance = Math.max(
		debt.remainingPrincipal - principalForPreview,
		0,
	);

	const applyServerError = (error: unknown) => {
		const apiError = normalizeDebtError(error);
		const extraMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (!message) {
				continue;
			}

			if ((PAYMENT_FORM_FIELDS as readonly string[]).includes(field)) {
				setError(field as FieldPath<DebtPaymentFormInput>, {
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
			showToast(PAYMENT_ERROR_FALLBACK, "error");
		}
	};

	const onSubmit = (values: DebtPaymentFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		const idempotencyKey = getPendingPaymentKey(debt.id);

		registerPayment.mutate(
			{
				id: debt.id,
				payload: toRegisterDebtPaymentPayload(
					{ ...values, idempotencyKey },
					timeZone,
				),
			},
			{
				onSuccess: () => {
					pendingPaymentKeys.delete(debt.id);
					showToast("Pago registrado correctamente", "success");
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
					className="flex min-h-0 max-h-[calc(100dvh-2rem)] flex-1 flex-col"
				>
					<Modal.Header>
						<Modal.Heading>Registrar pago</Modal.Heading>
					</Modal.Header>

					<Modal.Body className="flex min-h-0 flex-1 flex-col gap-s-4 overflow-y-auto">
						<Controller
							control={control}
							name="sourceAccountId"
							render={({ field, fieldState }) => (
								<Select
									label="Cuenta de origen"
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
							name="occurredAt"
							render={({ field, fieldState }) => (
								<TextField
									label="Fecha del pago"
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

						<div className="grid gap-s-4 sm:grid-cols-2">
							<Controller
								control={control}
								name="principalAmount"
								render={({ field, fieldState }) => (
									<TextField
										label="Capital"
										name={field.name}
										inputMode="numeric"
										placeholder="0"
										hint="Entero mayor o igual a 0; admite separadores de miles."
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
								name="interestAmount"
								render={({ field, fieldState }) => (
									<TextField
										label="Interés"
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
								control={control}
								name="insuranceAmount"
								render={({ field, fieldState }) => (
									<TextField
										label="Seguro"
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
								control={control}
								name="feesAmount"
								render={({ field, fieldState }) => (
									<TextField
										label="Comisiones"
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
						</div>

						<div className="flex flex-col gap-s-3 rounded-card border border-border bg-surface-2 p-s-4">
							<div className="flex flex-wrap items-center justify-between gap-s-2">
								<p className="text-small text-text-2">Total del pago</p>
								<output
									aria-label="Total del pago"
									className="num text-card font-semibold text-text-1"
								>
									{formatCop(totalAmount)}
								</output>
							</div>
							<p className="text-micro text-text-3">
								El desglose debe sumar el total del pago.
							</p>
							<div className="flex flex-wrap items-center justify-between gap-s-2">
								<p className="text-small text-text-2">Saldo después del pago</p>
								<output
									aria-label="Saldo después del pago"
									className="num text-card font-semibold text-text-1"
								>
									{formatCop(previewBalance)}
								</output>
							</div>
						</div>

						<p className="text-small text-text-2">{PAYMENT_NOTICE}</p>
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
							Registrar pago
						</Button>
					</Modal.Footer>
				</form>
			</Modal.Dialog>
		</Modal.Container>
	);
}

/**
 * Formulario «Registrar pago» con desglose (S2, S6, S9, S11): capital,
 * interés, seguro y comisiones suman el total; muestra la previsualización del
 * saldo después del pago y envía el pago con una clave de idempotencia estable
 * por sesión del diálogo.
 */
export function DebtPaymentDialog({
	debt,
	open,
	onOpenChange,
	onSaved,
}: DebtPaymentDialogProps) {
	const busyRef = useRef(false);

	const handleBackdropOpenChange = (next: boolean) => {
		if (!next && busyRef.current) {
			return;
		}

		onOpenChange(next);
	};

	// Sin `open` no se monta nada (KAN-295): dejar el backdrop montado mientras
	// el contenido se desmonta deja una capa invisible que bloquea la página.
	if (!open) {
		return null;
	}

	return (
		<Modal.Backdrop isOpen onOpenChange={handleBackdropOpenChange}>
			<DebtPaymentDialogContent
				key={debt.id}
				debt={debt}
				onOpenChange={onOpenChange}
				onSaved={onSaved}
				onBusyChange={(busy) => {
					busyRef.current = busy;
				}}
			/>
		</Modal.Backdrop>
	);
}
