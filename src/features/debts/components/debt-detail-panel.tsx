"use client";

import { useState } from "react";

import { Button, formatCop, Panel } from "@/src/components/ui";

import type { DebtView } from "../utils/types";
import { DebtPaymentDialog } from "./debt-payment-dialog";
import { DebtPaymentHistory } from "./debt-payment-history";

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

/** Fecha visible del diseño: `1 mar 2026`, sin depender de la zona horaria. */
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

function formatRatePercent(percent: number): string {
	return `${String(percent).replace(".", ",")} %`;
}

function DetailField({ label, value }: { label: string; value: string }) {
	return (
		<div className="flex flex-col gap-s-1">
			<dt className="text-micro text-text-3">{label}</dt>
			<dd className="num text-body text-text-1">{value}</dd>
		</div>
	);
}

/**
 * Detalle de una deuda (S2, S6, S9, S11): resumen del crédito, avance del plan,
 * botón «Registrar pago» e historial de pagos de la deuda.
 */
export function DebtDetailPanel({
	debt,
	onChanged,
}: {
	debt: DebtView;
	onChanged?: () => void;
}) {
	const [paymentOpen, setPaymentOpen] = useState(false);

	return (
		<div className="flex flex-col gap-s-4">
			<Panel as="section" className="flex flex-col gap-s-4">
				<div className="flex flex-wrap items-start justify-between gap-s-3">
					<div>
						<h2 className="text-card text-text-1">Detalle del {debt.name}</h2>
						<p className="mt-1 text-small text-text-2">{debt.creditor}</p>
					</div>
					<Button type="button" onClick={() => setPaymentOpen(true)}>
						Registrar pago
					</Button>
				</div>

				<dl className="grid gap-s-4 sm:grid-cols-2 lg:grid-cols-3">
					<DetailField
						label="Saldo de capital"
						value={formatCop(debt.remainingPrincipal)}
					/>
					<DetailField
						label="Cuota mensual"
						value={
							debt.installmentAmount !== null
								? formatCop(debt.installmentAmount)
								: "—"
						}
					/>
					<DetailField
						label="Próximo pago"
						value={formatDate(debt.nextDueDate)}
					/>
					<DetailField
						label="Capital inicial"
						value={formatCop(debt.initialPrincipal)}
					/>
					<DetailField
						label="Tasa"
						value={formatRatePercent(debt.annualRatePercent)}
					/>
					<DetailField
						label="avance del plan"
						value={`${debt.paidInstallments} de ${debt.totalInstallments} cuotas`}
					/>
				</dl>

				<DebtPaymentDialog
					debt={debt}
					open={paymentOpen}
					onOpenChange={setPaymentOpen}
					onSaved={() => onChanged?.()}
				/>
			</Panel>

			<DebtPaymentHistory debtId={debt.id} />
		</div>
	);
}
