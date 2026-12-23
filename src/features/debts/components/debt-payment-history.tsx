"use client";

import { Button, formatCop, Panel } from "@/src/components/ui";

import { useDebtPayments } from "../hooks/use-debt-payments";
import type { DebtPaymentView } from "../utils/types";

const EMPTY_COPY =
	"Este crédito todavía no tiene pagos registrados. Registra el primero para ver el avance del plan.";
const ERROR_FALLBACK = "No pudimos cargar el historial de pagos.";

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

function countLabel(count: number): string {
	return `${count} ${count === 1 ? "pago" : "pagos"}`;
}

/** Número de cuota si el pago lo trae; si no, su posición en el historial. */
function installmentLabel(payment: DebtPaymentView, index: number): number {
	const candidate = (payment as { installmentNumber?: unknown })
		.installmentNumber;

	return typeof candidate === "number" && Number.isFinite(candidate)
		? candidate
		: index + 1;
}

const HEADERS = [
	"Fecha",
	"Cuota",
	"Capital",
	"Interés",
	"Seguro",
	"Comisiones",
	"Total",
] as const;

/**
 * Historial de pagos de una deuda (S6, S9, S11): tabla con fecha, cuota y
 * desglose completo del pago, más estados de carga, vacío y error con
 * reintento.
 */
export function DebtPaymentHistory({ debtId }: { debtId: string }) {
	const { data, isPending, isError, error, refetch } = useDebtPayments(debtId);
	const items = data?.items ?? [];

	return (
		<Panel as="section" className="flex flex-col gap-s-3">
			<div className="flex flex-wrap items-center justify-between gap-s-2">
				<h2 className="text-card text-text-1">Historial de pagos</h2>
				<span className="text-small text-text-3">
					{countLabel(items.length)}
				</span>
			</div>

			{isPending ? (
				<output className="block text-body text-text-2">
					Cargando historial de pagos…
				</output>
			) : isError ? (
				<div className="flex flex-col items-center gap-s-3 py-s-4 text-center">
					<p className="text-body text-text-2">
						{error?.message ?? ERROR_FALLBACK}
					</p>
					<Button type="button" tone="secondary" onClick={() => void refetch()}>
						Reintentar
					</Button>
				</div>
			) : items.length === 0 ? (
				<p className="py-s-4 text-center text-body text-text-2">{EMPTY_COPY}</p>
			) : (
				<div className="overflow-x-auto">
					<table className="w-full text-left text-small">
						<thead>
							<tr className="text-micro text-text-3">
								{HEADERS.map((header) => (
									<th key={header} scope="col" className="px-s-2 py-s-2">
										{header}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{items.map((payment, index) => (
								<tr
									key={payment.id}
									className="border-t border-border text-text-1"
								>
									<td className="num whitespace-nowrap px-s-2 py-s-2">
										{formatDate(payment.occurredAt)}
									</td>
									<td className="num px-s-2 py-s-2">
										{installmentLabel(payment, index)}
									</td>
									<td className="num whitespace-nowrap px-s-2 py-s-2">
										{formatCop(payment.principalAmount)}
									</td>
									<td className="num whitespace-nowrap px-s-2 py-s-2">
										{formatCop(payment.interestAmount)}
									</td>
									<td className="num whitespace-nowrap px-s-2 py-s-2">
										{formatCop(payment.insuranceAmount)}
									</td>
									<td className="num whitespace-nowrap px-s-2 py-s-2">
										{formatCop(payment.feesAmount)}
									</td>
									<td className="num whitespace-nowrap px-s-2 py-s-2 font-medium">
										{formatCop(payment.totalAmount)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</Panel>
	);
}
