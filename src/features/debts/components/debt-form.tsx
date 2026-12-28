"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import type { FieldPath } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import { Button, Select, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { useWorkspaceTimezone } from "@/src/features/workspaces/hooks/use-workspace";

import { useCreateDebt } from "../hooks/use-create-debt";
import { useUpdateDebt } from "../hooks/use-update-debt";
import {
	DEBT_FREQUENCY_OPTIONS,
	DEBT_TYPE_OPTIONS,
	DEFAULT_DEBT_FORM_VALUES,
	INTEREST_METHOD_OPTIONS,
} from "../utils/constants";
import { toDebtApiError } from "../utils/debt-api-errors";
import {
	formatBpsToPercent,
	toCreateDebtPayload,
	toUpdateDebtPayload,
} from "../utils/debt-payload";
import { debtSchema } from "../utils/debt-schema";
import type { DebtApiError, DebtFormValues, DebtView } from "../utils/types";

const EDIT_LOCKED_REASON =
	"El capital, la tasa, el método, las cuotas y las fechas no se pueden editar.";

const DEBT_FORM_FIELDS = [
	"name",
	"creditor",
	"type",
	"currency",
	"initialPrincipal",
	"annualRatePercent",
	"interestMethod",
	"installmentAmount",
	"frequency",
	"totalInstallments",
	"startDate",
	"nextDueDate",
	"notes",
] as const;

export interface DebtFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	debt?: DebtView | null;
	onSaved?: () => void;
}

type DebtFormInput = InferInput<typeof debtSchema>;

function toFormValues(debt: DebtView): DebtFormValues {
	return {
		name: debt.name,
		creditor: debt.creditor,
		type: debt.type,
		currency: debt.currency,
		initialPrincipal: String(debt.initialPrincipal),
		annualRatePercent: formatBpsToPercent(debt.annualRateBps),
		interestMethod: debt.interestMethod,
		installmentAmount:
			debt.installmentAmount !== null ? String(debt.installmentAmount) : "",
		frequency: debt.frequency,
		totalInstallments: String(debt.totalInstallments),
		startDate: debt.startDate.slice(0, 10),
		nextDueDate: debt.nextDueDate.slice(0, 10),
		notes: debt.notes ?? "",
	};
}

function normalizeDebtError(error: unknown): DebtApiError {
	if (typeof error === "object" && error !== null) {
		const candidate = error as Partial<DebtApiError>;

		if (
			typeof candidate.fieldErrors === "object" &&
			candidate.fieldErrors !== null
		) {
			return candidate as DebtApiError;
		}
	}

	return toDebtApiError(error);
}

interface DebtFormDialogContentProps extends Omit<DebtFormDialogProps, "open"> {
	onBusyChange?: (busy: boolean) => void;
}

function DebtFormDialogContent({
	onOpenChange,
	debt,
	onSaved,
	onBusyChange,
}: DebtFormDialogContentProps) {
	const isEdit = Boolean(debt);
	const [originalValues] = useState<DebtFormValues | null>(() =>
		debt ? toFormValues(debt) : null,
	);
	const [defaultValues] = useState<DebtFormValues>(
		() => originalValues ?? { ...DEFAULT_DEBT_FORM_VALUES },
	);
	const { control, handleSubmit, setError, clearErrors } = useForm<
		DebtFormInput,
		unknown,
		DebtFormValues
	>({
		resolver: valibotResolver(debtSchema),
		criteriaMode: "all",
		defaultValues,
	});

	const createDebt = useCreateDebt();
	const updateDebt = useUpdateDebt();
	const timeZone = useWorkspaceTimezone();
	const isBusy = createDebt.isPending || updateDebt.isPending;

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const applyServerError = (error: unknown, fallback: string) => {
		const apiError = normalizeDebtError(error);
		const extraMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (!message) {
				continue;
			}

			if ((DEBT_FORM_FIELDS as readonly string[]).includes(field)) {
				setError(field as FieldPath<DebtFormInput>, {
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
			showToast(fallback, "error");
		}
	};

	const onSubmit = (values: DebtFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		if (debt && originalValues) {
			updateDebt.mutate(
				{
					id: debt.id,
					payload: toUpdateDebtPayload(values, originalValues),
				},
				{
					onSuccess: () => {
						showToast("Cambios guardados correctamente", "success");
						onSaved?.();
						onOpenChange(false);
					},
					onError: (error) =>
						applyServerError(error, "No pudimos guardar los cambios."),
				},
			);
			return;
		}

		createDebt.mutate(toCreateDebtPayload(values, timeZone), {
			onSuccess: () => {
				showToast("Deuda creada correctamente", "success");
				onSaved?.();
				onOpenChange(false);
			},
			onError: (error) => applyServerError(error, "No pudimos crear la deuda."),
		});
	};

	return (
		<Modal.Container placement="center">
			<Modal.Dialog className="sm:max-w-[640px]">
				<form
					noValidate
					aria-busy={isBusy}
					onSubmit={handleSubmit(onSubmit)}
					className="flex min-h-0 max-h-[calc(100dvh-2rem)] flex-1 flex-col"
				>
					<Modal.Header>
						<Modal.Heading>
							{isEdit ? "Editar deuda" : "Nueva deuda"}
						</Modal.Heading>
					</Modal.Header>

					<Modal.Body className="flex min-h-0 flex-1 flex-col gap-s-4 overflow-y-auto">
						{isEdit ? (
							<p className="text-small text-text-2">{EDIT_LOCKED_REASON}</p>
						) : null}

						<Controller
							control={control}
							name="name"
							render={({ field, fieldState }) => (
								<TextField
									label="Nombre"
									name={field.name}
									placeholder="Crédito libre inversión"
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
							name="creditor"
							render={({ field, fieldState }) => (
								<TextField
									label="Acreedor"
									name={field.name}
									placeholder="Bancolombia"
									value={field.value ?? ""}
									onChange={field.onChange}
									error={fieldState.error?.message}
									isDisabled={isBusy}
									isRequired
								/>
							)}
						/>

						{!isEdit ? (
							<>
								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={control}
										name="type"
										render={({ field, fieldState }) => (
											<Select
												label="Tipo"
												name={field.name}
												options={DEBT_TYPE_OPTIONS}
												value={field.value ?? "PERSONAL_LOAN"}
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
										name="currency"
										render={({ field, fieldState }) => (
											<TextField
												label="Moneda"
												name={field.name}
												placeholder="COP"
												hint="Opcional. Código de 3 letras, por ejemplo COP."
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>
								</div>

								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={control}
										name="initialPrincipal"
										render={({ field, fieldState }) => (
											<TextField
												label="Capital inicial"
												name={field.name}
												inputMode="numeric"
												placeholder="5.000.000"
												hint="Entero positivo, sin decimales."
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
										name="annualRatePercent"
										render={({ field, fieldState }) => (
											<TextField
												label="Tasa anual (%)"
												name={field.name}
												inputMode="decimal"
												placeholder="19,4"
												hint="Acepta coma o punto decimal, por ejemplo 19,4."
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
												isRequired
											/>
										)}
									/>
								</div>

								<Controller
									control={control}
									name="interestMethod"
									render={({ field, fieldState }) => (
										<Select
											label="Método de interés"
											name={field.name}
											options={INTEREST_METHOD_OPTIONS}
											value={field.value ?? "FRENCH"}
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

								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={control}
										name="installmentAmount"
										render={({ field, fieldState }) => (
											<TextField
												label="Cuota"
												name={field.name}
												inputMode="numeric"
												placeholder="250.000"
												hint="Opcional. Si se omite, se calcula con la tasa y el plazo."
												value={field.value ?? ""}
												onChange={field.onChange}
												error={fieldState.error?.message}
												isDisabled={isBusy}
											/>
										)}
									/>

									<Controller
										control={control}
										name="frequency"
										render={({ field, fieldState }) => (
											<Select
												label="Frecuencia"
												name={field.name}
												options={DEBT_FREQUENCY_OPTIONS}
												value={field.value ?? "MONTHLY"}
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
								</div>

								<div className="grid gap-s-4 sm:grid-cols-2">
									<Controller
										control={control}
										name="totalInstallments"
										render={({ field, fieldState }) => (
											<TextField
												label="Número de cuotas"
												name={field.name}
												inputMode="numeric"
												placeholder="36"
												hint="Entero entre 1 y 600."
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
										name="startDate"
										render={({ field, fieldState }) => (
											<TextField
												label="Fecha de inicio"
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
								</div>

								<Controller
									control={control}
									name="nextDueDate"
									render={({ field, fieldState }) => (
										<TextField
											label="Próximo pago"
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
							</>
						) : null}

						<Controller
							control={control}
							name="notes"
							render={({ field, fieldState }) => (
								<TextField
									label="Notas"
									name={field.name}
									placeholder="Observaciones de la deuda"
									hint="Opcional."
									value={field.value ?? ""}
									onChange={field.onChange}
									error={fieldState.error?.message}
									isDisabled={isBusy}
								/>
							)}
						/>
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
							{isEdit ? "Guardar cambios" : "Crear deuda"}
						</Button>
					</Modal.Footer>
				</form>
			</Modal.Dialog>
		</Modal.Container>
	);
}

/**
 * Diálogo de alta y edición de deudas (S5, S9, S11).
 *
 * Usa valibot + React Hook Form; el alta envía `POST /api/v1/debts` con el
 * cuerpo exacto del contrato y la edición solo permite nombre, acreedor y
 * notas, enviando en `PATCH` únicamente los campos cambiados.
 */
export function DebtFormDialog({
	open,
	onOpenChange,
	debt,
	onSaved,
}: DebtFormDialogProps) {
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
				<DebtFormDialogContent
					key={debt?.id ?? "create"}
					onOpenChange={onOpenChange}
					debt={debt}
					onSaved={onSaved}
					onBusyChange={(busy) => {
						busyRef.current = busy;
					}}
				/>
			) : null}
		</Modal.Backdrop>
	);
}
