"use client";

import { Money, Panel } from "@/src/components/ui";

import type { BudgetProgressView } from "../utils/types";

export interface BudgetComparisonNamedItem {
	id: string;
	name: string;
}

export interface BudgetComparisonProps {
	items: readonly BudgetProgressView[];
	categories: readonly BudgetComparisonNamedItem[];
}

/**
 * Tabla comparativa presupuesto vs real (S2, S6): usa el gasto publicado del
 * mismo periodo consultado en el progreso y compara asignado contra gastado.
 */
export function BudgetComparison({ items, categories }: BudgetComparisonProps) {
	const categoryNames = new Map(
		categories.map((category) => [category.id, category.name]),
	);
	const resolveName = (item: BudgetProgressView) =>
		categoryNames.get(item.categoryId) ?? item.name;

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<h2 className="text-card text-text-1">Comparación presupuesto vs real</h2>
			<div className="overflow-x-auto">
				<table className="w-full border-collapse text-small">
					<caption className="sr-only">
						Comparación de asignado y gastado real por categoría en el periodo
					</caption>
					<thead>
						<tr className="border-b border-border text-left text-micro text-text-3">
							<th scope="col" className="py-s-2 pr-s-3 font-medium">
								Categoría
							</th>
							<th scope="col" className="py-s-2 pr-s-3 text-right font-medium">
								Asignado
							</th>
							<th scope="col" className="py-s-2 pr-s-3 text-right font-medium">
								Gastado
							</th>
							<th scope="col" className="py-s-2 text-right font-medium">
								Diferencia
							</th>
						</tr>
					</thead>
					<tbody>
						{items.map((item) => {
							const assigned = item.effectiveLimit;
							const difference = assigned - item.spentAmount;

							return (
								<tr
									key={item.id}
									className="border-b border-border last:border-b-0"
								>
									<td className="py-s-3 pr-s-3 text-text-1">
										{resolveName(item)}
									</td>
									<td className="py-s-3 pr-s-3 text-right">
										<Money value={assigned} />
									</td>
									<td className="py-s-3 pr-s-3 text-right">
										<Money value={item.spentAmount} />
									</td>
									<td className="py-s-3 text-right">
										<Money value={difference} />
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
		</Panel>
	);
}
