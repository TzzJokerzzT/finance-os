"use client";

import { Badge, type BadgeTone, Money } from "@/src/components/ui";

import {
	TRANSACTION_STATUS_LABELS,
	TRANSACTION_TYPE_LABELS,
} from "../utils/constants";
import type { Transaction, TransactionStatus } from "../utils/types";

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

const STATUS_TONES: Record<TransactionStatus, BadgeTone> = {
	DRAFT: "warning",
	POSTED: "success",
};

export interface MovementsTableNamedItem {
	id: string;
	name: string;
}

export interface MovementsTableProps {
	transactions: readonly Transaction[];
	accounts: readonly MovementsTableNamedItem[];
	categories: readonly MovementsTableNamedItem[];
	onSelect: (transaction: Transaction) => void;
}

/** Fecha visible del diseño: `31 dic 2024`, sin depender de la zona horaria. */
function formatOccurredAt(iso: string): string {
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

/**
 * Tabla del historial (S7/S8/S9): columnas del diseño, nombres de cuenta y
 * categoría resueltos en cliente, marca «Revertida» y apertura del detalle
 * desde una acción accesible por teclado.
 */
export function MovementsTable({
	transactions,
	accounts,
	categories,
	onSelect,
}: MovementsTableProps) {
	const accountNames = new Map(
		accounts.map((account) => [account.id, account.name]),
	);
	const categoryNames = new Map(
		categories.map((category) => [category.id, category.name]),
	);

	const resolveAccount = (id: string) => accountNames.get(id) ?? id;
	const resolveCategory = (id: string | null) =>
		id ? (categoryNames.get(id) ?? id) : "—";

	return (
		<div className="overflow-x-auto">
			<table className="w-full border-collapse text-small">
				<caption className="sr-only">
					Historial de movimientos con fecha, descripción, categoría, cuenta,
					estado y monto
				</caption>
				<thead>
					<tr className="border-b border-border text-left text-micro text-text-3">
						<th scope="col" className="py-s-2 pr-s-3 font-medium">
							Fecha
						</th>
						<th scope="col" className="py-s-2 pr-s-3 font-medium">
							Descripción
						</th>
						<th scope="col" className="py-s-2 pr-s-3 font-medium">
							Categoría
						</th>
						<th scope="col" className="py-s-2 pr-s-3 font-medium">
							Cuenta
						</th>
						<th scope="col" className="py-s-2 pr-s-3 font-medium">
							Estado
						</th>
						<th scope="col" className="py-s-2 text-right font-medium">
							Monto
						</th>
					</tr>
				</thead>
				<tbody>
					{transactions.map((transaction) => {
						const destination = transaction.destinationAccountId
							? ` → ${resolveAccount(transaction.destinationAccountId)}`
							: "";

						return (
							<tr
								key={transaction.id}
								onClick={() => onSelect(transaction)}
								className="cursor-pointer border-b border-border last:border-b-0 hover:bg-surface-2/50"
							>
								<td className="num py-s-3 pr-s-3 text-text-2">
									{formatOccurredAt(transaction.occurredAt)}
								</td>
								<td className="py-s-3 pr-s-3">
									<button
										type="button"
										onClick={(event) => {
											event.stopPropagation();
											onSelect(transaction);
										}}
										className="rounded-input text-left text-body text-text-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
									>
										{transaction.description}
									</button>
									<span className="mt-0.5 block text-micro text-text-3">
										{TRANSACTION_TYPE_LABELS[transaction.type] ??
											transaction.type}
									</span>
								</td>
								<td className="py-s-3 pr-s-3">
									<Badge tone="neutral">
										{resolveCategory(transaction.categoryId)}
									</Badge>
								</td>
								<td className="py-s-3 pr-s-3 text-text-2">
									{`${resolveAccount(transaction.accountId)}${destination}`}
								</td>
								<td className="py-s-3 pr-s-3">
									<div className="flex flex-wrap items-center gap-s-1">
										<Badge tone={STATUS_TONES[transaction.status]}>
											{TRANSACTION_STATUS_LABELS[transaction.status]}
										</Badge>
										{transaction.reversedAt ? (
											<Badge tone="danger" showDot>
												Revertida
											</Badge>
										) : null}
									</div>
								</td>
								<td className="py-s-3 text-right">
									<Money value={transaction.amount} />
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}
