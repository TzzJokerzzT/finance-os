"use client";

import { useEffect, useState } from "react";

import { Button, Panel, Select, TextField } from "@/src/components/ui";

import { TRANSACTION_TYPE_LABELS } from "../utils/constants";
import type { TransactionType } from "../utils/types";

const ALL_KEY = "__all__";

const FILTERABLE_TYPES: readonly TransactionType[] = [
	"INCOME",
	"EXPENSE",
	"TRANSFER",
	"ADJUSTMENT",
];

const TYPE_OPTIONS = [
	{ id: ALL_KEY, label: "Todos los tipos" },
	...FILTERABLE_TYPES.map((type) => ({
		id: type,
		label: TRANSACTION_TYPE_LABELS[type],
	})),
];

const SORT_BY_OPTIONS = [
	{ id: "occurredAt", label: "Fecha" },
	{ id: "amount", label: "Monto" },
];

const SORT_DIR_OPTIONS = [
	{ id: "desc", label: "Descendente" },
	{ id: "asc", label: "Ascendente" },
];

export interface MovementsFilterValues {
	search: string;
	type: string;
	accountId: string;
	categoryId: string;
	from: string;
	to: string;
	sortBy: string;
	sortDir: string;
}

export interface MovementsFilterOption {
	id: string;
	label: string;
}

export interface MovementsFiltersProps {
	values: MovementsFilterValues;
	accounts: readonly MovementsFilterOption[];
	categories: readonly MovementsFilterOption[];
	onChange: (patch: Partial<MovementsFilterValues>) => void;
	onClear: () => void;
}

function selectedOptionValue(
	value: string,
	options: readonly MovementsFilterOption[],
): string {
	if (!value) {
		return ALL_KEY;
	}

	return options.some((option) => option.id === value) ? value : ALL_KEY;
}

/**
 * Barra de filtros y orden del historial (S8/S9). Los campos de texto y fechas
 * conservan su borrador local para teclear sin perder caracteres mientras la
 * URL se actualiza; las selecciones reflejan el valor de la URL.
 */
export function MovementsFilters({
	values,
	accounts,
	categories,
	onChange,
	onClear,
}: MovementsFiltersProps) {
	const [searchValue, setSearchValue] = useState(values.search);
	const [fromValue, setFromValue] = useState(values.from);
	const [toValue, setToValue] = useState(values.to);

	useEffect(() => {
		setSearchValue(values.search);
		setFromValue(values.from);
		setToValue(values.to);
	}, [values.search, values.from, values.to]);

	const accountOptions: MovementsFilterOption[] = [
		{ id: ALL_KEY, label: "Todas las cuentas" },
		...accounts,
	];
	const categoryOptions: MovementsFilterOption[] = [
		{ id: ALL_KEY, label: "Todas las categorías" },
		...categories,
	];

	const handleAllableChange = (
		field: "type" | "accountId" | "categoryId",
		value: string | number | null,
	) => {
		onChange({
			[field]: value == null || value === ALL_KEY ? "" : String(value),
		});
	};

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div>
				<h2 className="text-card text-text-1">Filtros</h2>
				<p className="mt-1.5 text-body text-text-2">
					Ajusta la búsqueda, el tipo, la cuenta, la categoría y el rango de
					fechas.
				</p>
			</div>

			<div className="grid items-end gap-s-3 sm:grid-cols-2 xl:grid-cols-4">
				<TextField
					label="Buscar"
					name="search"
					type="search"
					placeholder="Descripción, cuenta o categoría"
					value={searchValue}
					onChange={(value) => {
						setSearchValue(value);
						onChange({ search: value });
					}}
				/>

				<Select
					label="Tipo"
					name="type"
					options={TYPE_OPTIONS}
					value={selectedOptionValue(values.type, TYPE_OPTIONS)}
					onValueChange={(value) => handleAllableChange("type", value)}
				/>

				<Select
					label="Cuenta"
					name="accountId"
					options={accountOptions}
					value={selectedOptionValue(values.accountId, accountOptions)}
					onValueChange={(value) => handleAllableChange("accountId", value)}
				/>

				<Select
					label="Categoría"
					name="categoryId"
					options={categoryOptions}
					value={selectedOptionValue(values.categoryId, categoryOptions)}
					onValueChange={(value) => handleAllableChange("categoryId", value)}
				/>

				<label className="flex flex-col gap-s-1">
					<span className="text-micro text-text-2">Desde</span>
					<input
						type="date"
						name="from"
						value={fromValue}
						onChange={(event) => {
							setFromValue(event.target.value);
							onChange({ from: event.target.value });
						}}
						className="h-9 w-full rounded-input border border-border bg-input-bg px-s-3 text-small text-text-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
					/>
				</label>

				<label className="flex flex-col gap-s-1">
					<span className="text-micro text-text-2">Hasta</span>
					<input
						type="date"
						name="to"
						value={toValue}
						onChange={(event) => {
							setToValue(event.target.value);
							onChange({ to: event.target.value });
						}}
						className="h-9 w-full rounded-input border border-border bg-input-bg px-s-3 text-small text-text-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
					/>
				</label>

				<Select
					label="Ordenar por"
					name="sortBy"
					options={SORT_BY_OPTIONS}
					value={values.sortBy}
					onValueChange={(value) => {
						if (typeof value === "string") {
							onChange({ sortBy: value });
						}
					}}
				/>

				<Select
					label="Dirección"
					name="sortDir"
					options={SORT_DIR_OPTIONS}
					value={values.sortDir}
					onValueChange={(value) => {
						if (typeof value === "string") {
							onChange({ sortDir: value });
						}
					}}
				/>
			</div>

			<div className="flex justify-end">
				<Button type="button" tone="secondary" onClick={onClear}>
					Limpiar filtros
				</Button>
			</div>
		</Panel>
	);
}
