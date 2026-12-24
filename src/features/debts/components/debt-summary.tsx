"use client";

import { Money, Panel } from "@/src/components/ui";

import type { DebtView } from "../utils/types";

/** Factor para convertir una cuota de la frecuencia dada a equivalente mensual. */
const MONTHLY_FREQUENCY_FACTOR: Record<DebtView["frequency"], number> = {
	WEEKLY: 52 / 12,
	BIWEEKLY: 26 / 12,
	MONTHLY: 1,
	QUARTERLY: 1 / 3,
};

function monthlyEquivalentInstallment(debt: DebtView): number {
	const installment = debt.installmentAmount ?? 0;

	return Math.round(installment * MONTHLY_FREQUENCY_FACTOR[debt.frequency]);
}

const MONTHS = [
	"ene",
	"feb",
	"mar",
	"abr",
	"may",
	"jun",
	"jul",
	"ago",
	"sep",
	"oct",
	"nov",
	"dic",
];

function formatDate(iso: string): string {
	const [datePart] = iso.split("T");
	const parts = datePart?.split("-") ?? [];
	const year = parts[0];
	const month = parts[1];
	const day = parts[2];

	if (!year || !month || !day) {
		return iso;
	}

	const monthLabel = MONTHS[Number(month) - 1];

	return monthLabel ? `${Number(day)} ${monthLabel} ${year}` : iso;
}

function earliestDueDate(debts: readonly DebtView[]): string | null {
	let earliest: string | null = null;
	let earliestTime = Number.POSITIVE_INFINITY;

	for (const debt of debts) {
		const time = new Date(debt.nextDueDate).getTime();

		if (Number.isNaN(time) || time >= earliestTime) {
			continue;
		}

		earliest = debt.nextDueDate;
		earliestTime = time;
	}

	return earliest;
}

/**
 * Resumen de obligaciones (S1, S9): deuda total, cuota mensual comprometida
 * de las deudas activas (normalizada a equivalente mensual según su
 * frecuencia), cantidad de obligaciones activas y próximo vencimiento activo.
 */
export function DebtSummary({ debts }: { debts: readonly DebtView[] }) {
	const activeDebts = debts.filter((debt) => debt.status === "ACTIVE");
	const totalDebt = debts.reduce(
		(total, debt) => total + debt.remainingPrincipal,
		0,
	);
	const monthlyCommitment = activeDebts.reduce(
		(total, debt) => total + monthlyEquivalentInstallment(debt),
		0,
	);
	const nextDueDate = earliestDueDate(activeDebts);

	return (
		<section aria-label="Resumen de deudas">
			<Panel className="grid gap-s-4 sm:grid-cols-2 xl:grid-cols-4">
				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Deuda total</p>
					<p className="num text-card text-text-1">
						<Money value={totalDebt} />
					</p>
				</div>

				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Cuota mensual comprometida</p>
					<p className="num text-card text-text-1">
						<Money value={monthlyCommitment} />
					</p>
				</div>

				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Obligaciones activas</p>
					<p className="num text-card text-text-1">{activeDebts.length}</p>
				</div>

				<div className="flex flex-col gap-s-1">
					<p className="text-micro text-text-3">Próximo vencimiento</p>
					<p className="num text-card text-text-1">
						{nextDueDate ? formatDate(nextDueDate) : "—"}
					</p>
				</div>
			</Panel>
		</section>
	);
}
