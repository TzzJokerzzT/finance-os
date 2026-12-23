"use client";

import { useState } from "react";

import { Badge, Button, Money, Panel } from "@/src/components/ui";

import { useDebtAmortization } from "../hooks/use-debt-amortization";
import type { DebtFrequency, DebtView } from "../utils/types";

const PAGE_SIZE = 10;
const LOADING_MESSAGE = "Cargando la tabla de amortización…";
const ERROR_FALLBACK_MESSAGE = "No pudimos cargar la tabla de amortización.";
const EMPTY_MESSAGE = "Sin cuotas en el plan.";

const SHORT_MONTHS = [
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

const LONG_MONTHS = [
	"enero",
	"febrero",
	"marzo",
	"abril",
	"mayo",
	"junio",
	"julio",
	"agosto",
	"septiembre",
	"octubre",
	"noviembre",
	"diciembre",
];

const rateFormatter = new Intl.NumberFormat("es-CO", {
	maximumFractionDigits: 2,
});

/** Fecha visible de cuota: `1 mar 2026`, sin depender de la zona horaria. */
function formatDueDate(iso: string): string {
	const [datePart] = iso.split("T");
	const parts = datePart?.split("-") ?? [];
	const year = parts[0];
	const month = parts[1];
	const day = parts[2];

	if (!year || !month || !day) {
		return iso;
	}

	const monthLabel = SHORT_MONTHS[Number(month) - 1];

	return monthLabel ? `${Number(day)} ${monthLabel} ${year}` : iso;
}

/** Fecha estimada de pago: `diciembre 2028`, sin depender de la zona horaria. */
function formatMonthYear(iso: string): string {
	const [datePart] = iso.split("T");
	const parts = datePart?.split("-") ?? [];
	const year = parts[0];
	const month = parts[1];

	if (!year || !month) {
		return iso;
	}

	const monthLabel = LONG_MONTHS[Number(month) - 1];

	return monthLabel ? `${monthLabel} ${year}` : iso;
}

function formatRatePercent(value: number): string {
	return rateFormatter.format(value);
}

/** La frecuencia mensual muestra la tasa periódica; el resto, la anual. */
function rateLabel(
	annualRatePercent: number,
	frequency: DebtFrequency,
): string {
	if (frequency === "MONTHLY") {
		return `${formatRatePercent(annualRatePercent / 12)} % mensual`;
	}

	return `${formatRatePercent(annualRatePercent)} % anual`;
}

/**
 * Tabla de amortización (S3, S7, S9): cuotas con capital, interés, pago total
 * y saldo; destaca la cuota actual con texto y `aria-current`, señala el abono
 * extra, muestra la fecha estimada de pago y el interés total del plan, y
 * pagina en cliente de 10 en 10.
 */
export function DebtAmortizationTable({ debt }: { debt: DebtView }) {
	const [pagination, setPagination] = useState({
		debtId: debt.id,
		page: 1,
	});
	const {
		data: schedule,
		isPending,
		isError,
		error,
		refetch,
	} = useDebtAmortization(debt.id);

	const page = pagination.debtId === debt.id ? pagination.page : 1;
	const installments = schedule?.installments ?? [];
	const totalPages = Math.max(1, Math.ceil(installments.length / PAGE_SIZE));
	const currentPage = Math.min(page, totalPages);
	const pageStart = (currentPage - 1) * PAGE_SIZE;
	const visibleInstallments = installments.slice(
		pageStart,
		pageStart + PAGE_SIZE,
	);
	const currentInstallmentNumber = installments[0]?.installmentNumber;
	const firstInstallment = installments[0];
	const lastInstallment = installments[installments.length - 1];
	const rangeStart = visibleInstallments[0]?.installmentNumber;
	const rangeEnd =
		visibleInstallments[visibleInstallments.length - 1]?.installmentNumber;

	const changePage = (nextPage: number) => {
		setPagination({ debtId: debt.id, page: nextPage });
	};

	const subtitle =
		schedule && firstInstallment && lastInstallment
			? `${debt.name} · cuotas ${firstInstallment.installmentNumber} a ${lastInstallment.installmentNumber} de ${debt.totalInstallments} · interés ${rateLabel(debt.annualRatePercent, schedule.frequency)}`
			: null;

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div>
				<h2 className="text-card text-text-1">Tabla de amortización</h2>
				{subtitle ? (
					<p className="mt-1.5 text-body text-text-2">{subtitle}</p>
				) : null}
			</div>

			{isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						{LOADING_MESSAGE}
					</output>
				</Panel>
			) : isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						{error?.message ?? ERROR_FALLBACK_MESSAGE}
					</p>
					<Button type="button" onClick={() => void refetch()}>
						Reintentar
					</Button>
				</Panel>
			) : !schedule ? (
				<Panel as="section" className="text-center">
					<p className="text-card text-text-1">{EMPTY_MESSAGE}</p>
				</Panel>
			) : (
				<>
					<dl className="grid grid-cols-2 gap-s-3 text-body">
						<div>
							<dt className="text-micro text-text-3">Fecha estimada de pago</dt>
							<dd className="num mt-0.5 text-text-1">
								{formatMonthYear(schedule.estimatedPayoffDate)}
							</dd>
						</div>
						<div>
							<dt className="text-micro text-text-3">Interés total</dt>
							<dd className="mt-0.5">
								<Money value={schedule.totalInterest} />
							</dd>
						</div>
					</dl>

					{installments.length === 0 ? (
						<Panel as="section" className="text-center">
							<p className="text-card text-text-1">{EMPTY_MESSAGE}</p>
						</Panel>
					) : (
						<>
							<div className="overflow-x-auto">
								<table className="w-full border-collapse text-small">
									<caption className="sr-only">
										Tabla de amortización con número de cuota, fecha, capital,
										interés, pago total y saldo
									</caption>
									<thead>
										<tr className="border-b border-border text-left text-micro text-text-3">
											<th scope="col" className="py-s-2 pr-s-3 font-medium">
												Cuota
											</th>
											<th scope="col" className="py-s-2 pr-s-3 font-medium">
												Fecha
											</th>
											<th
												scope="col"
												className="py-s-2 pr-s-3 text-right font-medium"
											>
												Capital
											</th>
											<th
												scope="col"
												className="py-s-2 pr-s-3 text-right font-medium"
											>
												Interés
											</th>
											<th
												scope="col"
												className="py-s-2 pr-s-3 text-right font-medium"
											>
												Pago total
											</th>
											<th scope="col" className="py-s-2 text-right font-medium">
												Saldo
											</th>
										</tr>
									</thead>
									<tbody>
										{visibleInstallments.map((installment) => {
											const isCurrent =
												installment.installmentNumber ===
												currentInstallmentNumber;

											return (
												<tr
													key={installment.installmentNumber}
													aria-current={isCurrent ? "true" : undefined}
													className={
														isCurrent
															? "border-b border-border bg-accent/10 last:border-b-0"
															: "border-b border-border last:border-b-0"
													}
												>
													<td className="py-s-3 pr-s-3">
														<div className="flex flex-wrap items-center gap-s-1">
															<span className="num text-text-1">
																{installment.installmentNumber}
															</span>
															{isCurrent ? (
																<Badge tone="info">cuota actual</Badge>
															) : null}
														</div>
													</td>
													<td className="num py-s-3 pr-s-3 text-text-2">
														{formatDueDate(installment.dueDate)}
													</td>
													<td className="py-s-3 pr-s-3 text-right">
														<Money value={installment.principalAmount} />
														{installment.extraPrincipalAmount > 0 ? (
															<div className="mt-0.5 flex flex-wrap items-center justify-end gap-s-1 text-micro text-text-3">
																<Badge tone="neutral">abono extra</Badge>
																<Money
																	value={installment.extraPrincipalAmount}
																/>
															</div>
														) : null}
													</td>
													<td className="py-s-3 pr-s-3 text-right">
														<Money value={installment.interestAmount} />
													</td>
													<td className="py-s-3 pr-s-3 text-right">
														<Money value={installment.totalPayment} />
													</td>
													<td className="py-s-3 text-right">
														<Money value={installment.closingBalance} />
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>

							<div className="flex flex-wrap items-center justify-between gap-s-3">
								<p className="text-body text-text-2">
									{`cuotas ${rangeStart} – ${rangeEnd} de ${debt.totalInstallments}`}
								</p>
								<div className="flex items-center gap-s-2">
									<Button
										type="button"
										tone="secondary"
										onClick={() => changePage(currentPage - 1)}
										isDisabled={currentPage <= 1}
									>
										Anterior
									</Button>
									<Button
										type="button"
										tone="secondary"
										onClick={() => changePage(currentPage + 1)}
										isDisabled={currentPage >= totalPages}
									>
										Siguiente
									</Button>
								</div>
							</div>
						</>
					)}
				</>
			)}
		</Panel>
	);
}
