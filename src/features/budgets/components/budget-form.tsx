"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Checkbox, Modal } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import type { FieldPath } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import { Button, Select, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { useCategories } from "@/src/features/movements/hooks/use-categories";
import { useWorkspaceTimezone } from "@/src/features/workspaces/hooks/use-workspace";
import { instantToDateOnlyInTimeZone } from "@/src/utils/zoned-date";

import { useCreateBudget } from "../hooks/use-create-budget";
import { useUpdateBudget } from "../hooks/use-update-budget";
import { toBudgetApiError } from "../utils/budget-api-errors";
import {
	toCreateBudgetPayload,
	toUpdateBudgetPayload,
} from "../utils/budget-payload";
import { budgetSchema } from "../utils/budget-schema";
import {
	DEFAULT_ALERT_THRESHOLDS,
	DEFAULT_BUDGET_FORM_VALUES,
} from "../utils/constants";
import type {
	BudgetApiError,
	BudgetFormValues,
	BudgetPeriodType,
	BudgetView,
} from "../utils/types";

export const BUDGET_MONTH_NAMES = [
	"enero",
	"febrero",
	"marzo",
	"abril",
	"mayo",
	"junio",
	"julio",
	"agosto",
	"septiembre",
	"octubre",
	"noviembre",
	"diciembre",
] as const;

const PERIOD_TYPE_OPTIONS: ReadonlyArray<{
	id: BudgetPeriodType;
	label: string;
}> = [
	{ id: "MONTHLY", label: "Mensual" },
	{ id: "CUSTOM", label: "Personalizado" },
];

const LOCKED_EDIT_REASON =
	"No se puede cambiar después de crear el presupuesto.";
const MONTHLY_DATES_REASON = "Se calculan con el mes del periodo.";

const BUDGET_FORM_FIELDS = [
	"categoryId",
	"name",
	"periodType",
	"startDate",
	"endDate",
	"limitAmount",
	"rolloverEnabled",
	"allowNegativeRollover",
	"alertThresholds",
] as const;

/** Clave `AAAA-MM` del mes actual en hora local. */
export function currentBudgetMonthKey(now: Date = new Date()): string {
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Desplaza una clave `AAAA-MM` en `delta` meses. */
export function shiftBudgetMonthKey(monthKey: string, delta: number): string {
	const [year, month] = monthKey.split("-").map(Number);
	const safeYear = year || new Date().getFullYear();
	const safeMonth = month && month >= 1 && month <= 12 ? month : 1;
	const date = new Date(Date.UTC(safeYear, safeMonth - 1 + delta, 1));

	return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
		2,
		"0",
	)}`;
}

/** Claves de los últimos `count` meses, del más reciente al más antiguo. */
export function recentBudgetMonthKeys(
	count: number,
	now: Date = new Date(),
): string[] {
	const current = currentBudgetMonthKey(now);

	return Array.from({ length: count }, (_, index) =>
		shiftBudgetMonthKey(current, -index),
	);
}

/** `2026-11` → `noviembre de 2026`. */
export function formatBudgetMonth(monthKey: string): string {
	const [year, month] = monthKey.split("-").map(Number);

	if (!year || !month || month < 1 || month > 12) {
		return monthKey;
	}

	return `${BUDGET_MONTH_NAMES[month - 1]} de ${year}`;
}

/** Primer y último día `AAAA-MM-DD` del mes indicado (por defecto, el actual). */
export function budgetMonthBounds(monthKey?: string): {
	startDate: string;
	endDate: string;
} {
	const key = monthKey ?? currentBudgetMonthKey();
	const [rawYear, rawMonth] = key.split("-").map(Number);
	const now = new Date();
	const year = rawYear || now.getFullYear();
	const month =
		rawMonth && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : now.getMonth() + 1;
	const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
	const monthText = String(month).padStart(2, "0");

	return {
		startDate: `${year}-${monthText}-01`,
		endDate: `${year}-${monthText}-${String(lastDay).padStart(2, "0")}`,
	};
}

export interface BudgetFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	budget?: BudgetView | null;
	defaultMonthKey?: string;
	onSaved?: () => void;
}

type BudgetFormInput = InferInput<typeof budgetSchema>;

function toFormValues(budget: BudgetView, timeZone?: string): BudgetFormValues {
	return {
		categoryId: budget.categoryId,
		name: budget.name,
		periodType: budget.periodType,
		startDate:
			instantToDateOnlyInTimeZone(budget.startDate, timeZone) ??
			budget.startDate.slice(0, 10),
		endDate:
			instantToDateOnlyInTimeZone(budget.endDate, timeZone) ??
			budget.endDate.slice(0, 10),
		limitAmount: String(budget.limitAmount),
		rolloverEnabled: budget.rolloverEnabled,
		allowNegativeRollover: budget.allowNegativeRollover,
		alertThresholds: budget.alertThresholds,
	};
}

function buildCreateDefaults(monthKey?: string): BudgetFormValues {
	const bounds = budgetMonthBounds(monthKey);

	return {
		...DEFAULT_BUDGET_FORM_VALUES,
		startDate: bounds.startDate,
		endDate: bounds.endDate,
		alertThresholds: [...DEFAULT_ALERT_THRESHOLDS],
	};
}

function isMappedBudgetError(error: unknown): error is BudgetApiError {
	if (typeof error !== "object" || error === null) {
		return false;
	}

	const candidate = error as Partial<BudgetApiError>;

	return (
		typeof candidate.fieldErrors === "object" && candidate.fieldErrors !== null
	);
}

function normalizeBudgetError(error: unknown): BudgetApiError {
	return isMappedBudgetError(error) ? error : toBudgetApiError(error);
}

function parseThresholdsInput(raw: string): number[] | undefined {
	const tokens = raw
		.split(/[,;\s]+/)
		.map((token) => token.trim())
		.filter(Boolean);

	if (tokens.length === 0) {
		return undefined;
	}

	return tokens.map((token) => Number(token));
}

interface BudgetFormDialogContentProps
	extends Omit<BudgetFormDialogProps, "open"> {
	onBusyChange?: (busy: boolean) => void;
}

function BudgetFormDialogContent({
	onOpenChange,
	budget,
	defaultMonthKey,
	onSaved,
	onBusyChange,
}: BudgetFormDialogContentProps) {
	const isEdit = Boolean(budget);
	const timeZone = useWorkspaceTimezone();
	const [originalValues] = useState<BudgetFormValues | null>(() =>
		budget ? toFormValues(budget, timeZone) : null,
	);
	const [defaultValues] = useState<BudgetFormValues>(
		() => originalValues ?? buildCreateDefaults(defaultMonthKey),
	);
	const [thresholdsInput, setThresholdsInput] = useState(() =>
		(defaultValues.alertThresholds ?? [...DEFAULT_ALERT_THRESHOLDS]).join(", "),
	);

	const { control, handleSubmit, watch, setError, clearErrors, setValue } =
		useForm<BudgetFormInput, unknown, BudgetFormValues>({
			resolver: valibotResolver(budgetSchema),
			criteriaMode: "all",
			defaultValues,
		});

	const categoriesQuery = useCategories({
		type: "EXPENSE",
		includeInactive: true,
	});
	const createBudget = useCreateBudget();
	const updateBudget = useUpdateBudget();
	const isBusy = createBudget.isPending || updateBudget.isPending;

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const categoryOptions = useMemo(() => {
		const items = categoriesQuery.data?.items ?? [];

		return items
			.filter(
				(category) =>
					category.type === "EXPENSE" &&
					(category.isActive || category.id === originalValues?.categoryId),
			)
			.map((category) => ({ id: category.id, label: category.name }));
	}, [categoriesQuery.data, originalValues]);

	const periodType = watch("periodType");
	const rolloverEnabled = watch("rolloverEnabled") === true;

	const applyServerError = (error: unknown, fallback: string) => {
		const apiError = normalizeBudgetError(error);
		const extraMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (
				(BUDGET_FORM_FIELDS as readonly string[]).includes(field) &&
				message
			) {
				setError(field as FieldPath<BudgetFormInput>, {
					type: "server",
					message,
				});
				continue;
			}

			if (message) {
				extraMessages.push(message);
			}
		}

		if (apiError.message) {
			showToast(apiError.message, "error");
		} else if (extraMessages.length > 0) {
			showToast(extraMessages.join(" "), "error");
		} else if (Object.keys(apiError.fieldErrors).length === 0) {
			showToast(fallback, "error");
		}
	};

	const onSubmit = (values: BudgetFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		const normalizedValues: BudgetFormValues = {
			...values,
			allowNegativeRollover: values.rolloverEnabled
				? values.allowNegativeRollover
				: false,
		};

		if (budget && originalValues) {
			updateBudget.mutate(
				{
					id: budget.id,
					payload: toUpdateBudgetPayload(normalizedValues, originalValues),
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

		createBudget.mutate(toCreateBudgetPayload(normalizedValues, timeZone), {
			onSuccess: () => {
				showToast("Presupuesto creado correctamente", "success");
				onSaved?.();
				onOpenChange(false);
			},
			onError: (error) =>
				applyServerError(error, "No pudimos crear el presupuesto."),
		});
	};

	const handlePeriodTypeChange = (next: BudgetPeriodType) => {
		setValue("periodType", next, { shouldValidate: true, shouldDirty: true });

		if (next === "MONTHLY") {
			const bounds = budgetMonthBounds(defaultMonthKey);
			setValue("startDate", bounds.startDate, { shouldValidate: true });
			setValue("endDate", bounds.endDate, { shouldValidate: true });
		}
	};

	const datesDisabled =
		isBusy || isEdit || (periodType ?? "MONTHLY") === "MONTHLY";
	const datesDisabledReason = isEdit
		? LOCKED_EDIT_REASON
		: MONTHLY_DATES_REASON;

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
							{isEdit ? "Editar presupuesto" : "Nuevo presupuesto"}
						</Modal.Heading>
					</Modal.Header>

					<Modal.Body className="flex min-h-0 flex-1 flex-col gap-s-4 overflow-y-auto">
						{!isEdit ? (
							<p className="text-small text-text-2">
								Asigna un monto a una categoría. El progreso se calcula con los
								movimientos del periodo elegido.
							</p>
						) : null}

						<Controller
							control={control}
							name="categoryId"
							render={({ field, fieldState }) => (
								<Select
									label="Categoría"
									name={field.name}
									placeholder="Selecciona una categoría"
									options={categoryOptions}
									value={field.value ?? ""}
									onValueChange={(value) => {
										if (typeof value === "string") {
											field.onChange(value);
										}
									}}
									error={fieldState.error?.message}
									isDisabled={isBusy || isEdit}
									disabledReason={isEdit ? LOCKED_EDIT_REASON : undefined}
									isRequired
								/>
							)}
						/>

						<Controller
							control={control}
							name="name"
							render={({ field, fieldState }) => (
								<TextField
									label="Nombre"
									name={field.name}
									placeholder="Alimentación"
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
							name="limitAmount"
							render={({ field, fieldState }) => (
								<TextField
									label="Monto asignado"
									name={field.name}
									inputMode="numeric"
									placeholder="1600000"
									hint="en pesos colombianos, sin decimales · mínimo $10.000"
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
							name="periodType"
							render={({ field, fieldState }) => (
								<Select
									label="Periodo"
									name={field.name}
									options={PERIOD_TYPE_OPTIONS}
									value={field.value ?? "MONTHLY"}
									onValueChange={(value) => {
										if (typeof value === "string") {
											handlePeriodTypeChange(value as BudgetPeriodType);
										}
									}}
									error={fieldState.error?.message}
									isDisabled={isBusy || isEdit}
									disabledReason={isEdit ? LOCKED_EDIT_REASON : undefined}
								/>
							)}
						/>

						<div className="grid gap-s-4 sm:grid-cols-2">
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
										isDisabled={datesDisabled}
										disabledReason={
											datesDisabled ? datesDisabledReason : undefined
										}
									/>
								)}
							/>
							<Controller
								control={control}
								name="endDate"
								render={({ field, fieldState }) => (
									<TextField
										label="Fecha de fin"
										name={field.name}
										placeholder="AAAA-MM-DD"
										hint="Formato AAAA-MM-DD."
										value={field.value ?? ""}
										onChange={field.onChange}
										error={fieldState.error?.message}
										isDisabled={datesDisabled}
										disabledReason={
											datesDisabled ? datesDisabledReason : undefined
										}
									/>
								)}
							/>
						</div>

						<Controller
							control={control}
							name="rolloverEnabled"
							render={({ field }) => (
								<div className="flex flex-col gap-s-1">
									<Checkbox
										name={field.name}
										inputRef={field.ref}
										isSelected={Boolean(field.value)}
										onChange={(isSelected) => {
											field.onChange(isSelected);
											if (!isSelected) {
												setValue("allowNegativeRollover", false);
											}
										}}
										isDisabled={isBusy}
										className="items-start"
									>
										<Checkbox.Content className="text-small text-text-1">
											<Checkbox.Control>
												<Checkbox.Indicator />
											</Checkbox.Control>
											Arrastrar el saldo no usado al siguiente periodo
										</Checkbox.Content>
									</Checkbox>
									<p className="text-micro text-text-3">
										opcional · el disponible de este mes se suma al monto del
										mes siguiente
									</p>
								</div>
							)}
						/>

						<Controller
							control={control}
							name="allowNegativeRollover"
							render={({ field }) => (
								<div className="flex flex-col gap-s-1">
									<Checkbox
										name={field.name}
										inputRef={field.ref}
										isSelected={Boolean(field.value)}
										onChange={field.onChange}
										isDisabled={isBusy || !rolloverEnabled}
										className="items-start"
									>
										<Checkbox.Content className="text-small text-text-1">
											<Checkbox.Control>
												<Checkbox.Indicator />
											</Checkbox.Control>
											Permitir arrastre negativo
										</Checkbox.Content>
									</Checkbox>
									<p className="text-micro text-text-3">
										Solo aplica cuando el arrastre está activo.
									</p>
								</div>
							)}
						/>

						<Controller
							control={control}
							name="alertThresholds"
							render={({ field, fieldState }) => (
								<TextField
									label="Umbrales de alerta"
									name={field.name}
									inputMode="numeric"
									placeholder="70, 90, 100"
									hint="Opcionales, separados por coma. Por defecto 70, 90 y 100."
									value={thresholdsInput}
									onChange={(raw) => {
										setThresholdsInput(raw);
										field.onChange(parseThresholdsInput(raw));
									}}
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
							{isEdit ? "Guardar cambios" : "Crear presupuesto"}
						</Button>
					</Modal.Footer>
				</form>
			</Modal.Dialog>
		</Modal.Container>
	);
}

/**
 * Diálogo de alta y edición de presupuestos (S1, S5, S8, S9).
 *
 * Usa valibot + React Hook Form; el alta envía `POST /api/v1/budgets` con el
 * cuerpo exacto del contrato y la edición envía solo los campos cambiados en
 * `PATCH /api/v1/budgets/{id}`. Los errores del backend se mapean con
 * `toBudgetApiError` y se pintan en su campo sin cerrar el diálogo.
 */
export function BudgetFormDialog({
	open,
	onOpenChange,
	budget,
	defaultMonthKey,
	onSaved,
}: BudgetFormDialogProps) {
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
				<BudgetFormDialogContent
					key={budget?.id ?? "create"}
					onOpenChange={onOpenChange}
					budget={budget}
					defaultMonthKey={defaultMonthKey}
					onSaved={onSaved}
					onBusyChange={(busy) => {
						busyRef.current = busy;
					}}
				/>
			) : null}
		</Modal.Backdrop>
	);
}
