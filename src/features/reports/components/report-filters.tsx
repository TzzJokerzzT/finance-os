"use client";

import { Checkbox } from "@heroui/react";

import { Panel, Select, TextField } from "@/src/components/ui";
import { useAccounts } from "@/src/features/accounts/hooks/use-accounts";
import type { PeriodSelection } from "@/src/features/analytics/period/period-types";
import { PERIOD_PRESET_LABELS } from "@/src/features/analytics/period/period-types";
import { useCategories } from "@/src/features/movements/hooks/use-categories";
import { TRANSACTION_TYPE_OPTIONS } from "@/src/features/movements/utils/constants";

import {
	ALL_FILTER_VALUE,
	REPORT_CURRENCY_OPTIONS,
	REPORT_DEBT_STATUS_OPTIONS,
	REPORT_GOAL_STATUS_OPTIONS,
} from "../utils/constants";
import type { ReportCatalogEntry, ReportFilterState } from "../utils/types";

export interface ReportFiltersProps {
	entry: ReportCatalogEntry;
	state: ReportFilterState;
	period: PeriodSelection;
	onChange: (patch: Partial<ReportFilterState>) => void;
}

function selectValue(value: string): string {
	return value || ALL_FILTER_VALUE;
}

function clearAllValue(value: string | number | null): string {
	return value == null || value === ALL_FILTER_VALUE ? "" : String(value);
}

function AccountFilter({
	value,
	onChange,
}: {
	value: string;
	onChange: (value: string) => void;
}) {
	const accountsQuery = useAccounts({ includeInactive: true, limit: 100 });
	const options = [
		{ id: ALL_FILTER_VALUE, label: "Todas las cuentas" },
		...(accountsQuery.data?.items ?? []).map((account) => ({
			id: account.id,
			label: account.name,
		})),
	];

	return (
		<Select
			label="Cuenta"
			name="accountId"
			options={options}
			value={selectValue(value)}
			onValueChange={(next) => onChange(clearAllValue(next))}
		/>
	);
}

function CategoryFilter({
	value,
	onChange,
}: {
	value: string;
	onChange: (value: string) => void;
}) {
	const categoriesQuery = useCategories({ includeInactive: true });
	const options = [
		{ id: ALL_FILTER_VALUE, label: "Todas las categorías" },
		...(categoriesQuery.data?.items ?? []).map((category) => ({
			id: category.id,
			label: category.name,
		})),
	];

	return (
		<Select
			label="Categoría"
			name="categoryId"
			options={options}
			value={selectValue(value)}
			onValueChange={(next) => onChange(clearAllValue(next))}
		/>
	);
}

function periodLabel(period: PeriodSelection): string {
	if (period.preset === "CUSTOM" && period.from && period.to) {
		return `${period.from} a ${period.to}`;
	}

	return PERIOD_PRESET_LABELS[period.preset];
}

/**
 * Filtros del catálogo (S3): solo se montan los controles que la entrada del
 * catálogo declara en `allowedFilters`. El periodo proviene del selector
 * global del encabezado y no se duplica aquí.
 */
export function ReportFilters({
	entry,
	state,
	period,
	onChange,
}: ReportFiltersProps) {
	const allowed = new Set(entry.allowedFilters);
	const hasPeriod =
		allowed.has("preset") || allowed.has("from") || allowed.has("to");
	const hasAccountFilter = allowed.has("accountIds");
	const hasCategoryFilter = allowed.has("categoryIds");

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div>
				<h2 className="text-card text-text-1">Filtros</h2>
				<p className="mt-1.5 text-body text-text-2">
					Los filtros disponibles dependen del tipo de reporte elegido.
				</p>
			</div>

			{hasPeriod ? (
				<p className="text-small text-text-2">
					{`Periodo global: ${periodLabel(period)}. Se toma del selector del encabezado.`}
				</p>
			) : null}

			<div className="grid gap-s-3 sm:grid-cols-2">
				{allowed.has("currency") ? (
					<Select
						label="Moneda"
						name="currency"
						options={REPORT_CURRENCY_OPTIONS}
						value={selectValue(state.currency)}
						onValueChange={(next) =>
							onChange({ currency: clearAllValue(next) })
						}
					/>
				) : null}

				{hasAccountFilter ? (
					<AccountFilter
						value={state.accountId}
						onChange={(accountId) => onChange({ accountId })}
					/>
				) : null}

				{hasCategoryFilter ? (
					<CategoryFilter
						value={state.categoryId}
						onChange={(categoryId) => onChange({ categoryId })}
					/>
				) : null}

				{allowed.has("transactionTypes") ? (
					<Select
						label="Tipo de transacción"
						name="transactionType"
						options={[
							{ id: ALL_FILTER_VALUE, label: "Todos los tipos" },
							...TRANSACTION_TYPE_OPTIONS,
						]}
						value={selectValue(state.transactionType)}
						onValueChange={(next) =>
							onChange({ transactionType: clearAllValue(next) })
						}
					/>
				) : null}

				{allowed.has("asOf") ? (
					<TextField
						label="Fecha de corte"
						name="asOf"
						type="date"
						value={state.asOf}
						onChange={(asOf) => onChange({ asOf })}
					/>
				) : null}

				{allowed.has("debtId") ? (
					<TextField
						label="Deuda"
						name="debtId"
						placeholder="ID de la deuda"
						value={state.debtId}
						onChange={(debtId) => onChange({ debtId })}
					/>
				) : null}

				{allowed.has("debtStatus") ? (
					<Select
						label="Estado de la deuda"
						name="debtStatus"
						options={REPORT_DEBT_STATUS_OPTIONS}
						value={selectValue(state.debtStatus)}
						onValueChange={(next) =>
							onChange({ debtStatus: clearAllValue(next) })
						}
					/>
				) : null}

				{allowed.has("goalStatus") ? (
					<Select
						label="Estado de la meta"
						name="goalStatus"
						options={REPORT_GOAL_STATUS_OPTIONS}
						value={selectValue(state.goalStatus)}
						onValueChange={(next) =>
							onChange({ goalStatus: clearAllValue(next) })
						}
					/>
				) : null}

				{allowed.has("year") ? (
					<TextField
						label="Año del reporte"
						name="year"
						inputMode="numeric"
						value={state.year}
						onChange={(year) => onChange({ year })}
					/>
				) : null}
			</div>

			{allowed.has("includeInactive") ? (
				<Checkbox
					name="includeInactive"
					isSelected={state.includeInactive}
					onChange={(isSelected) => onChange({ includeInactive: isSelected })}
					className="items-start"
				>
					<Checkbox.Content className="text-small text-text-2">
						<Checkbox.Control>
							<Checkbox.Indicator />
						</Checkbox.Control>
						Incluir cuentas inactivas
					</Checkbox.Content>
				</Checkbox>
			) : null}
		</Panel>
	);
}
