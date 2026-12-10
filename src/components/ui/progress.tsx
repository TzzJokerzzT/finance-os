import { ProgressBar } from "@heroui/react";

import { classes } from "./classes";
import { formatCop, formatPercent } from "./money";

export type BudgetStatus = "normal" | "alert" | "over";

/** Umbrales de design/system.md: 90 % alerta, más de 100 % excedido. */
export function resolveBudgetStatus(percentage: number): BudgetStatus {
	if (percentage > 100) {
		return "over";
	}

	if (percentage >= 90) {
		return "alert";
	}

	return "normal";
}

const statusCopy: Record<BudgetStatus, string> = {
	normal: "en curso",
	alert: "en alerta",
	over: "excedido",
};

const statusColor = {
	normal: "accent",
	alert: "warning",
	over: "danger",
} as const;

/**
 * Progreso de presupuesto: barra de 5 px y, siempre, texto con el consumo y el
 * porcentaje. El color cambia con el umbral, pero el estado también se lee.
 */
export function BudgetProgress({
	label,
	spent,
	budget,
	className,
}: {
	label: string;
	spent: number;
	budget: number;
	className?: string;
}) {
	const percentage = budget > 0 ? (spent / budget) * 100 : 0;
	const status = resolveBudgetStatus(percentage);
	const percentageText = formatPercent(percentage);

	return (
		<ProgressBar
			value={Math.min(percentage, 100)}
			maxValue={100}
			color={statusColor[status]}
			aria-label={`${label}: ${percentageText} consumido, ${statusCopy[status]}`}
			className={classes("gap-s-1", className)}
		>
			<span data-slot="label" className="text-small text-text-1">
				{label}
			</span>
			<ProgressBar.Output className="num text-micro text-text-2">
				{formatCop(spent)} / {formatCop(budget)} · {percentageText}
			</ProgressBar.Output>
			<ProgressBar.Track className="h-[5px] rounded-pill bg-surface-2">
				<ProgressBar.Fill className="rounded-pill" />
			</ProgressBar.Track>
		</ProgressBar>
	);
}
