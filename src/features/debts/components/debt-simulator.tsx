"use client";

import { useState } from "react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import type { FieldPath } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import {
	Button,
	formatCop,
	Money,
	Panel,
	Select,
	TextField,
} from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { useSimulateExtraPayments } from "../hooks/use-simulate-extra-payments";
import {
	DEFAULT_SIMULATION_FORM_VALUES,
	SIMULATION_STRATEGY_OPTIONS,
} from "../utils/constants";
import { toDebtApiError } from "../utils/debt-api-errors";
import { toSimulateExtraPaymentsPayload } from "../utils/debt-payload";
import { simulationSchema } from "../utils/debt-schema";
import type {
	DebtApiError,
	DebtView,
	SimulationFormValues,
} from "../utils/types";

/** Aviso de solo lectura exigido por S4 y S9. */
export const SIMULATION_WARNING =
	"Es una simulación: no modifica tu plan de pagos, tus saldos ni tus movimientos.";

const INACTIVE_DEBT_MESSAGE =
	"La simulación solo está disponible para deudas activas.";

const SIMULATION_FORM_FIELDS = [
	"strategy",
	"oneTimeExtraAmount",
	"recurringExtraAmount",
	"applyAtInstallment",
] as const;

const PAYOFF_MONTH_FORMATTER = new Intl.DateTimeFormat("es-CO", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

/** Fecha ISO → mes y año (`diciembre de 2028`). */
export function formatPayoffMonth(iso: string): string {
	const date = new Date(iso);

	if (Number.isNaN(date.getTime())) {
		return iso;
	}

	return PAYOFF_MONTH_FORMATTER.format(date);
}

type SimulationFormInput = InferInput<typeof simulationSchema>;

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

export interface DebtSimulatorProps {
	debt: DebtView;
}

/**
 * Simulador comparativo de abonos extra (S4, S8, S9, S11).
 *
 * Usa valibot + React Hook Form y `POST /api/v1/debts/{id}/simulate` a través
 * de `useSimulateExtraPayments`. Es de solo lectura: no invalida ni modifica
 * cachés, y avisa siempre que es una simulación. Compara el escenario base con
 * el simulado en intereses, última cuota, cuotas y días de ahorro.
 */
export function DebtSimulator({ debt }: DebtSimulatorProps) {
	const [defaultValues] = useState<SimulationFormValues>(() => ({
		...DEFAULT_SIMULATION_FORM_VALUES,
	}));
	const { control, handleSubmit, reset, clearErrors, setError } = useForm<
		SimulationFormInput,
		unknown,
		SimulationFormValues
	>({
		resolver: valibotResolver(simulationSchema),
		criteriaMode: "all",
		defaultValues,
	});
	const simulate = useSimulateExtraPayments();

	const isInactive = debt.status !== "ACTIVE";
	const isBusy = simulate.isPending;

	const applyServerError = (error: unknown, fallback: string) => {
		const apiError = normalizeDebtError(error);
		const extraMessages: string[] = [];

		for (const [field, message] of Object.entries(apiError.fieldErrors)) {
			if (
				(SIMULATION_FORM_FIELDS as readonly string[]).includes(field) &&
				message
			) {
				setError(field as FieldPath<SimulationFormInput>, {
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

	const onSubmit = (values: SimulationFormValues) => {
		if (isInactive || isBusy) {
			return;
		}

		clearErrors();

		simulate.mutate(
			{
				id: debt.id,
				payload: toSimulateExtraPaymentsPayload(values),
			},
			{
				onError: (error) =>
					applyServerError(error, "No pudimos calcular la simulación."),
			},
		);
	};

	const handleClear = () => {
		reset({ ...DEFAULT_SIMULATION_FORM_VALUES });
		clearErrors();
		simulate.reset();
	};

	const simulation = simulate.data;

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div className="flex flex-col gap-s-2">
				<h2 className="text-card text-text-1">Simulador de abono extra</h2>
				<p className="text-small text-text-2">{SIMULATION_WARNING}</p>
				{isInactive ? (
					<p className="text-small text-warning">{INACTIVE_DEBT_MESSAGE}</p>
				) : null}
			</div>

			<form
				noValidate
				aria-busy={isBusy}
				onSubmit={handleSubmit(onSubmit)}
				className="flex flex-col gap-s-4"
			>
				<div className="grid gap-s-4 sm:grid-cols-2">
					<Controller
						control={control}
						name="recurringExtraAmount"
						render={({ field, fieldState }) => (
							<TextField
								label="Abono extra por mes"
								name={field.name}
								inputMode="numeric"
								placeholder="150.000"
								hint={`entre $0 y $1.000.000 al mes, además de la cuota de ${formatCop(
									debt.installmentAmount ?? 0,
								)}`}
								value={field.value ?? ""}
								onChange={field.onChange}
								error={fieldState.error?.message}
								isDisabled={isBusy || isInactive}
								isRequired
							/>
						)}
					/>

					<Controller
						control={control}
						name="oneTimeExtraAmount"
						render={({ field, fieldState }) => (
							<TextField
								label="Abono extra único"
								name={field.name}
								inputMode="numeric"
								placeholder="0"
								value={field.value ?? ""}
								onChange={field.onChange}
								error={fieldState.error?.message}
								isDisabled={isBusy || isInactive}
							/>
						)}
					/>
				</div>

				<Controller
					control={control}
					name="strategy"
					render={({ field, fieldState }) => (
						<Select
							label="Estrategia"
							name={field.name}
							options={SIMULATION_STRATEGY_OPTIONS}
							value={field.value ?? "REDUCE_TERM"}
							onValueChange={(value) => {
								if (typeof value === "string") {
									field.onChange(value);
								}
							}}
							error={fieldState.error?.message}
							isDisabled={isBusy || isInactive}
						/>
					)}
				/>

				<div className="flex flex-wrap gap-s-2">
					<Button
						type="submit"
						isLoading={isBusy}
						isDisabled={isBusy || isInactive}
					>
						Simular abono
					</Button>
					<Button
						type="button"
						tone="secondary"
						onClick={handleClear}
						isDisabled={isBusy}
					>
						Quitar abono
					</Button>
				</div>
			</form>

			{simulation ? (
				<Panel as="section" className="flex flex-col gap-s-4">
					<h3 className="text-card text-text-1">Resultado de la simulación</h3>

					<dl className="grid gap-s-3 sm:grid-cols-2">
						<div className="flex flex-col gap-s-1">
							<dt className="text-micro text-text-3">Ahorro en intereses</dt>
							<dd className="text-body text-text-1">
								<Money value={simulation.savings.interestSaved} />
							</dd>
						</div>
						<div className="flex flex-col gap-s-1">
							<dt className="text-micro text-text-3">Nueva última cuota</dt>
							<dd className="text-body text-text-1">
								{formatPayoffMonth(simulation.simulated.estimatedPayoffDate)}
							</dd>
						</div>
						<div className="flex flex-col gap-s-1">
							<dt className="text-micro text-text-3">Cuotas menos</dt>
							<dd className="num text-body tabular-nums text-text-1">
								{simulation.savings.installmentsSaved}
							</dd>
						</div>
						<div className="flex flex-col gap-s-1">
							<dt className="text-micro text-text-3">Días menos</dt>
							<dd className="num text-body tabular-nums text-text-1">
								{simulation.savings.daysSaved}
							</dd>
						</div>
					</dl>

					<div className="flex flex-col gap-s-1">
						<h4 className="text-small font-medium text-text-1">
							Interés total del plan
						</h4>
						<p className="text-small text-text-2">
							{`Plan base: ${formatCop(simulation.baseline.totalInterest)}`}
						</p>
						<p className="text-small text-text-2">
							{`Con abonos extra: ${formatCop(
								simulation.simulated.totalInterest,
							)}`}
						</p>
					</div>

					<div className="flex flex-col gap-s-1">
						<h4 className="text-small font-medium text-text-1">
							Cuotas del plan
						</h4>
						<p className="text-small text-text-2">
							{`Plan base: ${simulation.baseline.installmentCount} cuotas`}
						</p>
						<p className="text-small text-text-2">
							{`Con abonos extra: ${simulation.simulated.installments.length} cuotas`}
						</p>
					</div>
				</Panel>
			) : null}
		</Panel>
	);
}
