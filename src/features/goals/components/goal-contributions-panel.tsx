"use client";

import { useMemo, useState } from "react";

import { Button, Money, Panel } from "@/src/components/ui";
import { useAccounts } from "@/src/features/accounts/hooks/use-accounts";
import { useTransaction } from "@/src/features/movements/hooks/use-transaction";

import { useGoalContributions } from "../hooks/use-goal-contributions";
import { GOAL_CONTRIBUTION_KIND_LABELS } from "../utils/constants";
import type { GoalContributionView, SavingsGoalView } from "../utils/types";
import { GoalWithdrawalDialog } from "./goal-withdrawal-dialog";

const EMPTY_COPY = "Esta meta aún no tiene aportes registrados.";
const ERROR_FALLBACK = "No pudimos cargar el historial de aportes.";
const HELPER_COPY = "Cada aporte es una transferencia real entre cuentas";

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
	return `${count} ${count === 1 ? "aporte" : "aportes"}`;
}

function signedAmount(item: GoalContributionView): number {
	return item.kind === "WITHDRAWAL" ? -item.amount : item.amount;
}

const HEADERS = [
	"Fecha",
	"Cuenta origen",
	"Cuenta destino",
	"Movimiento",
	"Monto aportado",
] as const;

/**
 * Fila del historial: resuelve las cuentas reales desde el movimiento
 * vinculado (KAN-327). El aporte guarda la cuenta de la meta en `accountId`;
 * el origen real es la cuenta del movimiento (`accountId` de la transacción) y
 * el destino es su `destinationAccountId` (la meta en aportes por
 * transferencia, la cuenta destino en retiros). Si el movimiento no está
 * disponible se cae a la cuenta del registro.
 */
function GoalContributionRow({
	item,
	accountNames,
}: {
	item: GoalContributionView;
	accountNames: Map<string, string>;
}) {
	const transactionQuery = useTransaction(item.transactionId);
	const transaction = transactionQuery.data;
	const sourceAccountId = transaction?.accountId ?? item.accountId;
	const destinationAccountId = transaction?.destinationAccountId ?? null;
	const sourceLabel = transactionQuery.isPending
		? "…"
		: (accountNames.get(sourceAccountId) ?? sourceAccountId);
	const destinationLabel = transactionQuery.isPending
		? "…"
		: destinationAccountId
			? (accountNames.get(destinationAccountId) ?? destinationAccountId)
			: "—";

	return (
		<tr className="border-t border-border text-text-1">
			<td className="num whitespace-nowrap px-s-2 py-s-2">
				{formatDate(item.occurredAt)}
			</td>
			<td className="px-s-2 py-s-2">{sourceLabel}</td>
			<td className="px-s-2 py-s-2">{destinationLabel}</td>
			<td className="px-s-2 py-s-2">
				<div className="flex flex-col gap-0.5">
					<span className="text-text-1">
						{GOAL_CONTRIBUTION_KIND_LABELS[item.kind] ?? item.kind}
					</span>
					<span className="num text-micro text-text-3">
						{item.transactionId}
					</span>
				</div>
			</td>
			<td className="num whitespace-nowrap px-s-2 py-s-2 font-medium">
				<Money value={signedAmount(item)} showSign />
			</td>
		</tr>
	);
}

/**
 * Historial de aportes y retiros de una meta (S2, S4, S5): tabla con fecha,
 * cuenta origen resuelta, movimiento vinculado y monto firmado, más estados de
 * carga, vacío y error con reintento; permite abrir el retiro de la meta.
 */
export function GoalContributionsPanel({ goal }: { goal: SavingsGoalView }) {
	const [withdrawalOpen, setWithdrawalOpen] = useState(false);
	const { data, isPending, isError, error, refetch } = useGoalContributions(
		goal.id,
	);
	const accountsQuery = useAccounts({ includeInactive: true, limit: 100 });
	const items = data?.items ?? [];

	const accountNames = useMemo(() => {
		const names = new Map<string, string>();

		for (const account of accountsQuery.data?.items ?? []) {
			names.set(account.id, account.name);
		}

		return names;
	}, [accountsQuery.data]);

	return (
		<Panel as="section" className="flex flex-col gap-s-3">
			<div className="flex flex-wrap items-start justify-between gap-s-2">
				<div className="flex flex-col gap-s-1">
					<h2 className="text-card text-text-1">
						Historial de aportes · {goal.name}
					</h2>
					<p className="text-small text-text-2">{HELPER_COPY}</p>
				</div>
				<div className="flex flex-wrap items-center gap-s-2">
					<span className="text-small text-text-3">
						{countLabel(items.length)}
					</span>
					<Button type="button" onClick={() => setWithdrawalOpen(true)}>
						Registrar retiro
					</Button>
				</div>
			</div>

			{isPending ? (
				<output className="block text-body text-text-2">
					Cargando aportes…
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
							{items.map((item) => (
								<GoalContributionRow
									key={item.id}
									item={item}
									accountNames={accountNames}
								/>
							))}
						</tbody>
					</table>
				</div>
			)}

			<GoalWithdrawalDialog
				goal={goal}
				open={withdrawalOpen}
				onOpenChange={setWithdrawalOpen}
			/>
		</Panel>
	);
}
