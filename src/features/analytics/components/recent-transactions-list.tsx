"use client";

import { Badge, Money, Panel } from "@/src/components/ui";

import { TRANSACTION_TYPE_LABELS } from "../utils/constants";
import { formatShortDate } from "../utils/format";
import type { RecentTransactionView } from "../utils/types";

/** Transacciones recientes del periodo (S3), sin recalcular importes. */
export function RecentTransactionsList({
	transactions,
}: {
	transactions: readonly RecentTransactionView[];
}) {
	return (
		<Panel as="section" className="flex flex-col gap-s-3">
			<h2 className="text-card text-text-1">Transacciones recientes</h2>
			{transactions.length === 0 ? (
				<p className="text-body text-text-2">
					No hay transacciones recientes en este periodo.
				</p>
			) : (
				<ul className="flex flex-col divide-y divide-border">
					{transactions.map((transaction) => (
						<li
							key={transaction.id}
							className="flex flex-wrap items-start justify-between gap-s-3 py-s-3 first:pt-0 last:pb-0"
						>
							<div className="min-w-0">
								<p className="text-body text-text-1">
									{transaction.description}
								</p>
								<p className="mt-0.5 flex flex-wrap items-center gap-s-2 text-small text-text-3">
									<span>
										{TRANSACTION_TYPE_LABELS[transaction.type] ??
											transaction.type}
									</span>
									<span aria-hidden="true">·</span>
									<span>{transaction.categoryName ?? "Sin categoría"}</span>
									<span aria-hidden="true">·</span>
									<span>{transaction.accountName}</span>
									<span aria-hidden="true">·</span>
									<span>{formatShortDate(transaction.occurredAt)}</span>
								</p>
							</div>
							<div className="flex items-center gap-s-2">
								<Money value={transaction.amount} />
								<Badge tone="neutral">{transaction.currency}</Badge>
							</div>
						</li>
					))}
				</ul>
			)}
		</Panel>
	);
}
