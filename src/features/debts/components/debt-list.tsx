"use client";

import { useState } from "react";

import type { BadgeTone } from "@/src/components/ui";
import { Badge, Button, Money, Panel } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { useUpdateDebt } from "../hooks/use-update-debt";
import { DEBT_STATUS_LABELS, DEBT_TYPE_LABELS } from "../utils/constants";
import type { DebtStatus, DebtView } from "../utils/types";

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

const STATUS_TONE: Record<DebtStatus, BadgeTone> = {
	ACTIVE: "info",
	PAID_OFF: "success",
	CANCELLED: "neutral",
};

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

function formatRatePercent(value: number): string {
	return `${String(value).replace(".", ",")} %`;
}

/** Deudas activas primero y, dentro de cada grupo, por vencimiento ascendente. */
export function sortDebtsByDueDate(debts: readonly DebtView[]): DebtView[] {
	return [...debts].sort((left, right) => {
		const leftRank = left.status === "ACTIVE" ? 0 : 1;
		const rightRank = right.status === "ACTIVE" ? 0 : 1;

		if (leftRank !== rightRank) {
			return leftRank - rightRank;
		}

		return (
			new Date(left.nextDueDate).getTime() -
			new Date(right.nextDueDate).getTime()
		);
	});
}

export interface DebtListProps {
	debts: readonly DebtView[];
	selectedDebtId?: string | null;
	onSelect: (debt: DebtView) => void;
	onEdit: (debt: DebtView) => void;
}

/**
 * Listado de deudas (S1, S5, S9): tarjetas ordenadas por vencimiento con
 * acreedor, capital pendiente, tasa, próxima cuota, avance del plan y estado;
 * acciones para ver detalle, editar, cancelar o reactivar.
 */
export function DebtList({
	debts,
	selectedDebtId,
	onSelect,
	onEdit,
}: DebtListProps) {
	const updateDebt = useUpdateDebt();
	const [busyDebtId, setBusyDebtId] = useState<string | null>(null);
	const sortedDebts = sortDebtsByDueDate(debts);

	const changeStatus = (debt: DebtView, status: "ACTIVE" | "CANCELLED") => {
		if (updateDebt.isPending) {
			return;
		}

		setBusyDebtId(debt.id);
		updateDebt.mutate(
			{ id: debt.id, payload: { status } },
			{
				onSuccess: () =>
					showToast(
						status === "CANCELLED"
							? "Deuda cancelada correctamente"
							: "Deuda reactivada correctamente",
						"success",
					),
				onError: (error) =>
					showToast(
						error.message ?? "No pudimos actualizar la deuda.",
						"error",
					),
				onSettled: () => setBusyDebtId(null),
			},
		);
	};

	return (
		<ul aria-label="Listado de deudas" className="flex flex-col gap-s-3">
			{sortedDebts.map((debt) => {
				const isSelected = selectedDebtId === debt.id;
				const isBusy = busyDebtId === debt.id;

				return (
					<li key={debt.id} aria-current={isSelected ? "true" : undefined}>
						<Panel as="article" className="flex flex-col gap-s-4">
							<div className="flex flex-wrap items-start justify-between gap-s-3">
								<div className="flex flex-col gap-s-1">
									<h3 className="text-card text-text-1">{debt.name}</h3>
									<p className="text-small text-text-2">{debt.creditor}</p>
									<p className="text-small text-text-3">
										{DEBT_TYPE_LABELS[debt.type]}
									</p>
								</div>
								<Badge tone={STATUS_TONE[debt.status]}>
									{DEBT_STATUS_LABELS[debt.status]}
								</Badge>
							</div>

							<dl className="grid grid-cols-2 gap-s-3 sm:grid-cols-5">
								<div className="flex flex-col gap-s-1">
									<dt className="text-micro text-text-3">Capital pendiente</dt>
									<dd className="text-body text-text-1">
										<Money value={debt.remainingPrincipal} />
									</dd>
								</div>
								<div className="flex flex-col gap-s-1">
									<dt className="text-micro text-text-3">tasa</dt>
									<dd className="num text-body text-text-1">
										{formatRatePercent(debt.annualRatePercent)}
									</dd>
								</div>
								<div className="flex flex-col gap-s-1">
									<dt className="text-micro text-text-3">Próxima cuota</dt>
									<dd className="text-body text-text-1">
										{debt.installmentAmount !== null ? (
											<Money value={debt.installmentAmount} />
										) : (
											"—"
										)}
									</dd>
								</div>
								<div className="flex flex-col gap-s-1">
									<dt className="text-micro text-text-3">Próximo pago</dt>
									<dd className="num text-body text-text-1">
										{formatDate(debt.nextDueDate)}
									</dd>
								</div>
								<div className="flex flex-col gap-s-1">
									<dt className="text-micro text-text-3">avance del plan</dt>
									<dd className="num text-body text-text-1">
										{`${debt.paidInstallments} de ${debt.totalInstallments} cuotas`}
									</dd>
								</div>
							</dl>

							<div className="flex flex-wrap gap-s-2">
								<Button
									type="button"
									tone="secondary"
									onClick={() => onSelect(debt)}
									isDisabled={isBusy}
								>
									Ver detalle
								</Button>
								<Button
									type="button"
									tone="secondary"
									onClick={() => onEdit(debt)}
									isDisabled={isBusy}
								>
									Editar
								</Button>
								{debt.status === "ACTIVE" ? (
									<Button
										type="button"
										tone="danger"
										onClick={() => changeStatus(debt, "CANCELLED")}
										isDisabled={isBusy}
										isLoading={isBusy}
									>
										Cancelar
									</Button>
								) : null}
								{debt.status === "CANCELLED" ? (
									<Button
										type="button"
										tone="secondary"
										onClick={() => changeStatus(debt, "ACTIVE")}
										isDisabled={isBusy}
										isLoading={isBusy}
									>
										Reactivar
									</Button>
								) : null}
							</div>
						</Panel>
					</li>
				);
			})}
		</ul>
	);
}
