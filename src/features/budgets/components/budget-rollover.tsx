"use client";

import { formatCop } from "@/src/components/ui";
import { classes } from "@/src/components/ui/classes";

function hasRollover(rolloverAmount: number): boolean {
	return rolloverAmount !== 0;
}

export interface BudgetRolloverProps {
	limitAmount: number;
	rolloverAmount: number;
	effectiveLimit: number;
	className?: string;
}

/**
 * Desglose del monto de un presupuesto (S4, S8): límite base, arrastre y
 * total disponible. Sin arrastre solo muestra base y total con el mismo
 * importe, sin una etiqueta de arrastre vacía.
 */
export function BudgetRollover({
	limitAmount,
	rolloverAmount,
	effectiveLimit,
	className,
}: BudgetRolloverProps) {
	return (
		<div
			className={classes(
				"flex flex-wrap gap-x-s-2 gap-y-0.5 text-micro text-text-3",
				className,
			)}
		>
			<span className="num">Límite base: {formatCop(limitAmount)}</span>
			{hasRollover(rolloverAmount) ? (
				<span className="num">Arrastre: {formatCop(rolloverAmount)}</span>
			) : null}
			<span className="num">Total disponible: {formatCop(effectiveLimit)}</span>
		</div>
	);
}
