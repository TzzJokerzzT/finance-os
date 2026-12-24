"use client";

import { formatCop, formatPercent, Panel } from "@/src/components/ui";

import type { BudgetProgressView } from "../utils/types";

export interface BudgetSummaryNamedItem {
	id: string;
	name: string;
}

export interface BudgetSummaryProps {
	items: readonly BudgetProgressView[];
	monthLabel: string;
	categories?: readonly BudgetSummaryNamedItem[];
}

function joinNames(names: readonly string[]): string {
	if (names.length === 0) {
		return "";
	}

	if (names.length === 1) {
		return names[0] ?? "";
	}

	return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1] ?? ""}`;
}

function countLabel(count: number): string {
	return `${count} ${count === 1 ? "categoría" : "categorías"}`;
}

/**
 * Resumen del periodo (S1, S2, S9): asignado del mes, gastado, disponible,
 * categorías en alerta y presupuestos excedidos con su monto por encima.
 */
export function BudgetSummary({
	items,
	monthLabel,
	categories = [],
}: BudgetSummaryProps) {
	const categoryNames = new Map(
		categories.map((category) => [category.id, category.name]),
	);
	const resolveName = (item: BudgetProgressView) =>
		categoryNames.get(item.categoryId) ?? item.name;

	const assigned = items.reduce(
		(total, item) => total + item.effectiveLimit,
		0,
	);
	const spent = items.reduce((total, item) => total + item.spentAmount, 0);
	const available = assigned - spent;
	const spentPercent = assigned > 0 ? (spent / assigned) * 100 : 0;
	const availablePercent = assigned > 0 ? (available / assigned) * 100 : 0;

	const alerts = items.filter((item) => item.healthStatus === "WARNING");
	const exceeded = items.filter((item) => item.healthStatus === "EXCEEDED");
	const alertNote =
		alerts.length > 0
			? joinNames(alerts.map((item) => resolveName(item)))
			: "ninguna categoría en alerta";
	const exceededNote =
		exceeded.length > 0
			? exceeded
					.map(
						(item) =>
							`${resolveName(item)} · ${formatCop(item.spentAmount - item.effectiveLimit)} por encima`,
					)
					.join(" · ")
			: "ningún presupuesto excedido";

	return (
		<Panel
			as="section"
			aria-label="Resumen del periodo"
			className="grid gap-s-4 sm:grid-cols-2 xl:grid-cols-5"
		>
			<div className="flex flex-col gap-s-1">
				<p className="text-micro text-text-3">Asignado en {monthLabel}</p>
				<p className="num text-card text-text-1">{formatCop(assigned)}</p>
				<p className="text-micro text-text-3">{countLabel(items.length)}</p>
			</div>

			<div className="flex flex-col gap-s-1">
				<p className="text-micro text-text-3">Gastado</p>
				<p className="num text-card text-text-1">{formatCop(spent)}</p>
				<p className="text-micro text-text-3">
					{formatPercent(spentPercent)} de lo asignado
				</p>
			</div>

			<div className="flex flex-col gap-s-1">
				<p className="text-micro text-text-3">Disponible</p>
				<p className="num text-card text-text-1">{formatCop(available)}</p>
				<p className="text-micro text-text-3">
					{formatPercent(availablePercent)} del asignado
				</p>
			</div>

			<div className="flex flex-col gap-s-1">
				<p className="text-micro text-text-3">En alerta</p>
				<p className="num text-card text-text-1">{countLabel(alerts.length)}</p>
				<p className="text-micro text-text-3">{alertNote}</p>
			</div>

			<div className="flex flex-col gap-s-1">
				<p className="text-micro text-text-3">Excedido</p>
				<p className="num text-card text-text-1">
					{countLabel(exceeded.length)}
				</p>
				<p className="text-micro text-text-3">{exceededNote}</p>
			</div>
		</Panel>
	);
}
