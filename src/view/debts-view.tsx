"use client";

import { useState } from "react";

import { Badge, Button, Panel, TextField } from "@/src/components/ui";

import { DebtAmortizationTable } from "../features/debts/components/debt-amortization-table";
import { DebtDetailPanel } from "../features/debts/components/debt-detail-panel";
import { DebtFormDialog } from "../features/debts/components/debt-form";
import { DebtList } from "../features/debts/components/debt-list";
import { DebtSimulator } from "../features/debts/components/debt-simulator";
import { DebtSummary } from "../features/debts/components/debt-summary";
import { useDebts } from "../features/debts/hooks/use-debts";
import { DEBT_TYPE_LABELS } from "../features/debts/utils/constants";
import type { DebtView } from "../features/debts/utils/types";

type FormState = { mode: "create" } | { mode: "edit"; debt: DebtView } | null;

function normalizeText(value: string): string {
	return value
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

function debtSubtitle(debts: readonly DebtView[]): string {
	const count = debts.length;
	const currency = debts[0]?.currency ?? "COP";
	const noun = count === 1 ? "obligación" : "obligaciones";

	return `${count} ${noun} · ${currency}`;
}

/**
 * Vista de deudas y créditos (S1, S5, S9, S11): resumen de obligaciones,
 * listado ordenado por vencimiento con búsqueda, alta/edición de deudas y
 * detalle con tabla de amortización y simulador de abono extra.
 */
export default function DebtsView() {
	const debtsQuery = useDebts();
	const [search, setSearch] = useState("");
	const [selectedDebtId, setSelectedDebtId] = useState<string | null>(null);
	const [formState, setFormState] = useState<FormState>(null);

	const items = debtsQuery.data?.items ?? [];
	const normalizedSearch = normalizeText(search.trim());
	const filteredItems = normalizedSearch
		? items.filter((debt) =>
				[debt.name, debt.creditor, DEBT_TYPE_LABELS[debt.type]].some((value) =>
					normalizeText(value).includes(normalizedSearch),
				),
			)
		: items;
	const selectedDebt = selectedDebtId
		? (items.find((debt) => debt.id === selectedDebtId) ?? null)
		: null;

	const openCreate = () => setFormState({ mode: "create" });
	const closeForm = () => setFormState(null);

	return (
		<section className="flex flex-col gap-s-5">
			<div className="flex flex-wrap items-end justify-between gap-s-3">
				<div>
					<h2 className="text-page text-text-1">Deudas y créditos</h2>
					<p className="mt-1.5 text-body text-text-2">{debtSubtitle(items)}</p>
				</div>
				<div className="flex flex-wrap items-end gap-s-2">
					<div className="w-64">
						<TextField
							label="Buscar deudas"
							name="search"
							type="search"
							placeholder="Buscar por nombre o acreedor"
							value={search}
							onChange={setSearch}
						/>
					</div>
					<Button type="button" onClick={openCreate}>
						Nueva deuda
					</Button>
				</div>
			</div>

			{debtsQuery.isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						Cargando deudas…
					</output>
				</Panel>
			) : debtsQuery.isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<Badge tone="danger">Error</Badge>
					<p className="text-body text-text-2">
						{debtsQuery.error?.message ?? "No pudimos cargar las deudas."}
					</p>
					<Button
						type="button"
						tone="secondary"
						onClick={() => void debtsQuery.refetch()}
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
						Aún no tienes deudas registradas. Registra tu primera obligación
						para ver el avance del plan.
					</p>
					<Button type="button" tone="secondary" onClick={openCreate}>
						Registrar deuda
					</Button>
				</Panel>
			) : (
				<>
					<DebtSummary debts={items} />

					{filteredItems.length === 0 ? (
						<Panel as="section" className="text-center">
							<p className="text-body text-text-2">
								No encontramos deudas que coincidan con la búsqueda.
							</p>
						</Panel>
					) : (
						<DebtList
							debts={filteredItems}
							selectedDebtId={selectedDebtId}
							onSelect={(debt) => setSelectedDebtId(debt.id)}
							onEdit={(debt) => setFormState({ mode: "edit", debt })}
						/>
					)}

					{selectedDebt ? (
						<div className="flex flex-col gap-s-5">
							<DebtDetailPanel
								debt={selectedDebt}
								onChanged={() => {
									void debtsQuery.refetch();
								}}
							/>
							<DebtAmortizationTable debt={selectedDebt} />
							<DebtSimulator debt={selectedDebt} />
						</div>
					) : null}
				</>
			)}

			{formState ? (
				<DebtFormDialog
					key={formState.mode === "edit" ? formState.debt.id : "create"}
					open
					onOpenChange={(open) => {
						if (!open) {
							closeForm();
						}
					}}
					debt={formState.mode === "edit" ? formState.debt : null}
				/>
			) : null}
		</section>
	);
}
