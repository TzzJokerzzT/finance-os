"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import type { FieldPath, Resolver } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";

import { Button, formatCop, Select, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { useAccounts } from "@/src/features/accounts/hooks/use-accounts";
import type { Account } from "@/src/features/accounts/utils/types";
import { useWorkspaceTimezone } from "@/src/features/workspaces/hooks/use-workspace";

import { useCreateGoal } from "../hooks/use-create-goal";
import { useUpdateGoal } from "../hooks/use-update-goal";
import {
	DEFAULT_GOAL_FORM_VALUES,
	GOAL_PRIORITY_OPTIONS,
	GOAL_STATUS_OPTIONS,
} from "../utils/constants";
import { toGoalApiError } from "../utils/goal-api-errors";
import {
	toCreateSavingsGoalPayload,
	toUpdateSavingsGoalPayload,
} from "../utils/goal-payload";
import { createGoalSchema, updateGoalSchema } from "../utils/goal-schema";
import type {
	GoalApiError,
	SavingsGoalFormValues,
	SavingsGoalView,
} from "../utils/types";

const SUGGESTED_CONTRIBUTION_HINT =
	"El aporte sugerido se calcula con el restante y los meses que faltan para la fecha objetivo y puedes ajustarlo después.";
const ACCOUNT_LOCKED_REASON =
	"La cuenta asociada no se puede cambiar al editar la meta.";

const GOAL_FORM_FIELDS = [
	"name",
	"description",
	"targetAmount",
	"targetDate",
	"priority",
	"accountId",
	"status",
] as const;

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

function toFormValues(goal: SavingsGoalView): SavingsGoalFormValues {
	return {
		name: goal.name,
		description: goal.description ?? "",
		targetAmount: String(goal.targetAmount),
		targetDate: goal.targetDate ? goal.targetDate.slice(0, 10) : "",
		priority: goal.priority,
		accountId: goal.accountId,
		status: goal.status,
	};
}

export interface GoalFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	goal?: SavingsGoalView | null;
	onSaved?: () => void;
}

interface GoalFormDialogContentProps extends Omit<GoalFormDialogProps, "open"> {
	onBusyChange?: (busy: boolean) => void;
}

function GoalFormDialogContent({
	onOpenChange,
	goal,
	onSaved,
	onBusyChange,
}: GoalFormDialogContentProps) {
	const isEdit = Boolean(goal);
	const [originalValues] = useState<SavingsGoalFormValues | null>(() =>
		goal ? toFormValues(goal) : null,
	);
	const [defaultValues] = useState<SavingsGoalFormValues>(
		() => originalValues ?? { ...DEFAULT_GOAL_FORM_VALUES },
	);
	const resolver = valibotResolver(
		isEdit ? updateGoalSchema : createGoalSchema,
	) as unknown as Resolver<SavingsGoalFormValues>;
	const { control, handleSubmit, setError, clearErrors } = useForm<
		SavingsGoalFormValues,
		unknown,
		SavingsGoalFormValues
	>({
		resolver,
		criteriaMode: "all",
		defaultValues,
	});

	const createGoal = useCreateGoal();
	const updateGoal = useUpdateGoal();
	const timeZone = useWorkspaceTimezone();
	const isBusy = createGoal.isPending || updateGoal.isPending;
	const accountsQuery = useAccounts({ includeInactive: true, limit: 100 });

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const accountOptions = useMemo(() => {
		const items = accountsQuery.data?.items ?? [];
		const options = items
			.filter((account) => account.isActive && account.nature === "ASSET")
			.map((account) => ({
				id: account.id,
				label: accountOptionLabel(account),
			}));

		if (
			isEdit &&
			goal &&
			!options.some((option) => option.id === goal.accountId)
		) {
			const current = items.find((account) => account.id === goal.accountId);
			options.push({
				id: goal.accountId,
				label: current ? accountOptionLabel(current) : goal.accountId,
			});
		}

		return options;
	}, [accountsQuery.data, goal, isEdit]);

	const statusOptions = useMemo(
		() =>
			GOAL_STATUS_OPTIONS.filter(
				(option) => option.id !== "COMPLETED" || goal?.status === "COMPLETED",
			),
		[goal],
	);

	const applyServerError = (error: unknown, fallback: string) => {
		const apiError = normalizeGoalError(error);
		const extraMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (!message) {
				continue;
			}

			if ((GOAL_FORM_FIELDS as readonly string[]).includes(field)) {
				setError(field as FieldPath<SavingsGoalFormValues>, {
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

	const onSubmit = (values: SavingsGoalFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		if (goal && originalValues) {
			updateGoal.mutate(
				{
					id: goal.id,
					payload: toUpdateSavingsGoalPayload(values, originalValues, timeZone),
				},
				{
					onSuccess: () => {
						showToast("Meta actualizada correctamente", "success");
						onSaved?.();
						onOpenChange(false);
					},
					onError: (error) =>
						applyServerError(error, "No pudimos guardar los cambios."),
				},
			);
			return;
		}

		createGoal.mutate(toCreateSavingsGoalPayload(values, timeZone), {
			onSuccess: () => {
				showToast("Meta creada correctamente", "success");
				onSaved?.();
				onOpenChange(false);
			},
			onError: (error) =>
				applyServerError(error, "No pudimos crear la meta de ahorro."),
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
							{isEdit ? "Editar meta" : "Nueva meta"}
						</Modal.Heading>
					</Modal.Header>

					<Modal.Body className="flex min-h-0 flex-1 flex-col gap-s-4 overflow-y-auto">
						<Controller
							control={control}
							name="name"
							render={({ field, fieldState }) => (
								<TextField
									label="Nombre de la meta"
									name={field.name}
									placeholder="Ej. Bicicleta nueva"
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
								name="targetAmount"
								render={({ field, fieldState }) => (
									<TextField
										label="Monto objetivo (COP)"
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
								name="targetDate"
								render={({ field, fieldState }) => (
									<TextField
										label="Fecha objetivo"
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
						</div>

						<div className="grid gap-s-4 sm:grid-cols-2">
							<Controller
								control={control}
								name="accountId"
								render={({ field, fieldState }) => (
									<Select
										label="Cuenta asociada"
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
										isDisabled={isBusy || isEdit}
										disabledReason={isEdit ? ACCOUNT_LOCKED_REASON : undefined}
										isRequired={!isEdit}
									/>
								)}
							/>

							<Controller
								control={control}
								name="priority"
								render={({ field, fieldState }) => (
									<Select
										label="Prioridad"
										name={field.name}
										options={GOAL_PRIORITY_OPTIONS}
										value={field.value ?? "MEDIUM"}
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

						{isEdit ? (
							<Controller
								control={control}
								name="status"
								render={({ field, fieldState }) => (
									<Select
										label="Estado"
										name={field.name}
										options={statusOptions}
										value={field.value ?? "ACTIVE"}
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
						) : null}

						<Controller
							control={control}
							name="description"
							render={({ field, fieldState }) => (
								<TextField
									label="Descripción"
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

						<p className="text-small text-text-2">
							{SUGGESTED_CONTRIBUTION_HINT}
						</p>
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
							{isEdit ? "Guardar cambios" : "Crear meta"}
						</Button>
					</Modal.Footer>
				</form>
			</Modal.Dialog>
		</Modal.Container>
	);
}

/**
 * Diálogo de alta y edición de metas de ahorro (S3, S5, S7).
 *
 * Usa valibot + React Hook Form; el alta envía `POST /api/v1/savings-goals`
 * con el cuerpo exacto del contrato y la edición bloquea la cuenta asociada y
 * envía por `PATCH` únicamente los campos cambiados, incluido el estado.
 */
export function GoalFormDialog({
	open,
	onOpenChange,
	goal,
	onSaved,
}: GoalFormDialogProps) {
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
				<GoalFormDialogContent
					key={goal?.id ?? "create"}
					onOpenChange={onOpenChange}
					goal={goal}
					onSaved={onSaved}
					onBusyChange={(busy) => {
						busyRef.current = busy;
					}}
				/>
			) : null}
		</Modal.Backdrop>
	);
}
