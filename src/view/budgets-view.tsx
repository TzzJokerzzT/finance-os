"use client";

import { useEffect, useMemo, useState } from "react";

import { Badge, Button, Panel, Select, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { BudgetAlertsCenter } from "../features/budgets/components/budget-alerts-center";
import { BudgetComparison } from "../features/budgets/components/budget-comparison";
import {
	BudgetFormDialog,
	formatBudgetMonth,
	recentBudgetMonthKeys,
} from "../features/budgets/components/budget-form";
import { BudgetSummary } from "../features/budgets/components/budget-summary";
import { BudgetTable } from "../features/budgets/components/budget-table";
import { useBudgetsProgress } from "../features/budgets/hooks/use-budgets-progress";
import { useUpdateBudget } from "../features/budgets/hooks/use-update-budget";
import { getBudget } from "../features/budgets/services/budget-service";
import type { BudgetProgressView } from "../features/budgets/utils/types";
import { useCategories } from "../features/movements/hooks/use-categories";
import { useWorkspaceTimezone } from "../features/workspaces/hooks/use-workspace";
import {
	dateOnlyToEndOfDayInstant,
	dateOnlyToStartOfDayInstant,
} from "../utils/zoned-date";

type FormState =
	| { mode: "create" }
	| { mode: "edit"; budget: BudgetProgressView }
	| null;

function normalizeText(value: string): string {
	return value
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

function monthIsoBounds(
	monthKey: string,
	timeZone?: string,
): { from: string; to: string } {
	const [year, month] = monthKey.split("-").map(Number);
	const safeYear = year || new Date().getFullYear();
	const safeMonth = month && month >= 1 && month <= 12 ? month : 1;
	const lastDay = new Date(Date.UTC(safeYear, safeMonth, 0)).getUTCDate();
	const paddedMonth = String(safeMonth).padStart(2, "0");
	const paddedLastDay = String(lastDay).padStart(2, "0");

	return {
		from:
			dateOnlyToStartOfDayInstant(`${safeYear}-${paddedMonth}-01`, timeZone) ??
			"",
		to:
			dateOnlyToEndOfDayInstant(
				`${safeYear}-${paddedMonth}-${paddedLastDay}`,
				timeZone,
			) ?? "",
	};
}

/**
 * Vista de presupuestos (S1, S2, S4, S5, S6, S8, S9, S11): selector de periodo,
 * resumen, centro de alertas, listado editable con progreso accesible,
 * distinción base/arrastre/total y tabla comparativa presupuesto vs real.
 */
export default function BudgetsView() {
	const [selectedMonth, setSelectedMonth] = useState(
		() => recentBudgetMonthKeys(1)[0] ?? "",
	);
	const [extraMonthKeys, setExtraMonthKeys] = useState<string[]>([]);
	const periodOptions = useMemo(() => {
		const keys = [...recentBudgetMonthKeys(6), ...extraMonthKeys];
		const unique = [...new Set(keys)].sort((a, b) => b.localeCompare(a));

		return unique.map((key) => ({
			id: key,
			label: formatBudgetMonth(key),
		}));
	}, [extraMonthKeys]);
	const timeZone = useWorkspaceTimezone();
	const { from, to } = useMemo(
		() => monthIsoBounds(selectedMonth, timeZone),
		[selectedMonth, timeZone],
	);

	const progressQuery = useBudgetsProgress({ from, to });
	const categoriesQuery = useCategories({
		type: "EXPENSE",
		includeInactive: true,
	});
	const updateBudget = useUpdateBudget();

	const [search, setSearch] = useState("");
	const [formState, setFormState] = useState<FormState>(null);
	const [highlightedBudgetId, setHighlightedBudgetId] = useState<string | null>(
		null,
	);
	const [archivingId, setArchivingId] = useState<string | null>(null);

	const monthLabel = formatBudgetMonth(selectedMonth);
	const items = progressQuery.data?.items ?? [];
	const categories = categoriesQuery.data?.items ?? [];
	const categoryNames = new Map(
		categories.map((category) => [category.id, category.name]),
	);
	const alertCount = items.filter(
		(item) => item.healthStatus === "WARNING",
	).length;
	const subtitle = `${monthLabel} · ${alertCount} ${
		alertCount === 1 ? "categoría" : "categorías"
	} en alerta`;

	const normalizedSearch = normalizeText(search.trim());
	const filteredItems = normalizedSearch
		? items.filter((item) =>
				normalizeText(categoryNames.get(item.categoryId) ?? item.name).includes(
					normalizedSearch,
				),
			)
		: items;

	const progressData = progressQuery.data;

	useEffect(() => {
		if (!highlightedBudgetId || !progressData) {
			return;
		}

		const row = document.getElementById(`budget-row-${highlightedBudgetId}`);

		if (row && typeof row.scrollIntoView === "function") {
			row.scrollIntoView({ block: "center" });
		}
	}, [highlightedBudgetId, progressData]);

	const openCreate = () => setFormState({ mode: "create" });
	const openEdit = (budget: BudgetProgressView) =>
		setFormState({ mode: "edit", budget });
	const closeForm = () => setFormState(null);

	const openBudgetPeriod = async (budgetId: string) => {
		try {
			const budget = await getBudget(budgetId);
			const monthKey = budget.startDate.slice(0, 7);

			if (!monthKey) {
				return;
			}

			setExtraMonthKeys((keys) =>
				keys.includes(monthKey) ? keys : [...keys, monthKey],
			);
			setSelectedMonth(monthKey);
		} catch {
			showToast(
				"No pudimos abrir el presupuesto de la alerta. Revisa el periodo seleccionado.",
				"error",
			);
		}
	};

	const handleSelectBudget = (budgetId: string) => {
		setSearch("");
		setHighlightedBudgetId(budgetId);

		const currentItems = progressQuery.data?.items ?? [];

		if (currentItems.some((item) => item.id === budgetId)) {
			return;
		}

		void openBudgetPeriod(budgetId);
	};

	const archiveBudget = (budget: BudgetProgressView) => {
		if (updateBudget.isPending) {
			return;
		}

		setArchivingId(budget.id);
		updateBudget.mutate(
			{ id: budget.id, payload: { status: "ARCHIVED" } },
			{
				onSuccess: () =>
					showToast("Presupuesto archivado correctamente", "success"),
				onError: (error) =>
					showToast(
						error.message ?? "No pudimos archivar el presupuesto.",
						"error",
					),
				onSettled: () => setArchivingId(null),
			},
		);
	};

	return (
		<section className="flex flex-col gap-s-5">
			<div className="flex flex-wrap items-end justify-between gap-s-3">
				<div>
					<h2 className="text-page text-text-1">Presupuestos</h2>
					<p className="mt-1.5 text-body text-text-2">{subtitle}</p>
				</div>
				<div className="flex flex-wrap items-end gap-s-2">
					<div className="w-56">
						<Select
							aria-label="Periodo del presupuesto"
							name="period"
							options={periodOptions}
							value={selectedMonth}
							onValueChange={(value) => {
								if (typeof value === "string" && value) {
									setSelectedMonth(value);
								}
							}}
						/>
					</div>
					<Button type="button" onClick={openCreate}>
						Nuevo presupuesto
					</Button>
				</div>
			</div>

			<BudgetAlertsCenter onSelectBudget={handleSelectBudget} />

			{progressQuery.isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						cargando los presupuestos del periodo
					</output>
				</Panel>
			) : progressQuery.isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<Badge tone="danger">Error</Badge>
					<p className="text-body text-text-2">
						{progressQuery.error?.message ??
							"No pudimos cargar los presupuestos."}
					</p>
					<Button
						type="button"
						tone="secondary"
						onClick={() => void progressQuery.refetch()}
					>
						Reintentar
					</Button>
				</Panel>
			) : items.length === 0 ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						{`Aún no hay presupuestos para ${monthLabel}. Asigna un monto por categoría para empezar a comparar.`}
					</p>
					<Button type="button" tone="secondary" onClick={openCreate}>
						Crear presupuesto
					</Button>
				</Panel>
			) : (
				<>
					<BudgetSummary
						items={items}
						monthLabel={monthLabel}
						categories={categories}
					/>

					<Panel as="section" className="flex flex-col gap-s-4">
						<div className="flex flex-wrap items-end justify-between gap-s-3">
							<div>
								<h2 className="text-card text-text-1">
									Presupuestos por categoría
								</h2>
								<p className="mt-1.5 text-body text-text-2">
									{`${monthLabel} · gasto acumulado del mes`}
								</p>
							</div>
							<div className="w-64">
								<TextField
									label="Buscar una categoría del presupuesto"
									name="search"
									type="search"
									placeholder="Buscar categoría"
									value={search}
									onChange={setSearch}
								/>
							</div>
						</div>

						<BudgetTable
							items={filteredItems}
							categories={categories}
							onEdit={openEdit}
							onArchive={archiveBudget}
							archivingId={archivingId}
							highlightedBudgetId={highlightedBudgetId}
						/>
					</Panel>

					<BudgetComparison items={items} categories={categories} />
				</>
			)}

			{formState ? (
				<BudgetFormDialog
					key={
						formState.mode === "edit"
							? formState.budget.id
							: `create-${selectedMonth}`
					}
					open
					onOpenChange={(open) => {
						if (!open) {
							closeForm();
						}
					}}
					budget={formState.mode === "edit" ? formState.budget : null}
					defaultMonthKey={selectedMonth}
				/>
			) : null}
		</section>
	);
}
