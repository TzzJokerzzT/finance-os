"use client";

import { useState } from "react";
import { Modal } from "@heroui/react";

import { Badge, type BadgeTone, Button, Money } from "@/src/components/ui";
import { useAccounts } from "@/src/features/accounts/hooks/use-accounts";

import { useCategories } from "../hooks/use-categories";
import { useTransaction } from "../hooks/use-transaction";
import {
	TRANSACTION_STATUS_LABELS,
	TRANSACTION_TYPE_LABELS,
} from "../utils/constants";
import type { Transaction, TransactionStatus } from "../utils/types";
import { MovementAttachmentsSection } from "./movement-attachments-section";
import { ReverseMovementDialog } from "./reverse-movement-dialog";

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

function formatOccurredAt(iso: string): string {
	const [year, month, day] = iso.slice(0, 10).split("-");
	const monthLabel = MONTHS[Number(month) - 1];

	if (!year || !monthLabel || !day) {
		return iso;
	}

	return `${Number(day)} ${monthLabel} ${year}`;
}

function canReverseTransaction(transaction: Transaction): boolean {
	return (
		transaction.status === "POSTED" &&
		!transaction.reversedAt &&
		transaction.type !== "REVERSAL" &&
		!transaction.reversalOfId
	);
}

/**
 * Detalle de un movimiento (S7/S9/S12): carga la transacción, resuelve en
 * cliente los nombres de cuentas y categoría y expone «Revertir» solo cuando el
 * movimiento está registrado, no fue revertido y no es ya una reversión.
 */
export function MovementDetailDialog({
	transactionId,
	open,
	onOpenChange,
	onChanged,
}: {
	transactionId: string | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onChanged?: () => void;
}) {
	const [reverseOpen, setReverseOpen] = useState(false);
	const transactionQuery = useTransaction(open ? transactionId : null);
	const accountsQuery = useAccounts({ includeInactive: true, limit: 100 });
	const categoriesQuery = useCategories({ includeInactive: true });

	const transaction = transactionQuery.data;
	const accounts = accountsQuery.data?.items;
	const categories = categoriesQuery.data?.items;

	const handleOpenChange = (nextOpen: boolean) => {
		if (!nextOpen) {
			setReverseOpen(false);
		}

		onOpenChange(nextOpen);
	};

	const accountName = (id: string) =>
		accounts?.find((account) => account.id === id)?.name ?? id;
	const categoryName = (id: string) =>
		categories?.find((category) => category.id === id)?.name ?? id;

	const isReversal = Boolean(
		transaction &&
			(transaction.type === "REVERSAL" || transaction.reversalOfId),
	);
	const isLoading = Boolean(transactionId) && transactionQuery.isPending;

	return (
		<>
			<Modal.Backdrop isOpen={open} onOpenChange={handleOpenChange}>
				<Modal.Container placement="center">
					<Modal.Dialog className="sm:max-w-[520px]">
						<Modal.CloseTrigger aria-label="Cerrar el diálogo" />
						<Modal.Header>
							<Modal.Heading>Detalle del movimiento</Modal.Heading>
						</Modal.Header>
						<Modal.Body className="flex flex-col gap-s-4">
							{!transactionId ? (
								<p className="text-body text-text-2">
									Sin movimiento seleccionado.
								</p>
							) : isLoading ? (
								<output className="block text-body text-text-2">
									Cargando…
								</output>
							) : transactionQuery.isError ? (
								<div className="flex flex-col items-start gap-s-3">
									<Badge tone="danger">Error</Badge>
									<p className="text-body text-text-2">
										{transactionQuery.error?.message ??
											"No pudimos cargar el movimiento."}
									</p>
									<Button
										tone="secondary"
										onClick={() => void transactionQuery.refetch()}
									>
										Reintentar
									</Button>
								</div>
							) : transaction ? (
								<>
									<div className="flex flex-wrap items-center gap-s-2">
										<Badge tone={STATUS_TONES[transaction.status]}>
											{TRANSACTION_STATUS_LABELS[transaction.status]}
										</Badge>
										{transaction.reversedAt ? (
											<Badge tone="danger" showDot>
												Revertida
											</Badge>
										) : null}
										{isReversal ? (
											<Badge tone="info" showDot>
												Reversión
											</Badge>
										) : null}
									</div>

									<div className="flex flex-col gap-s-1">
										<Money
											value={transaction.amount}
											className="text-card text-text-1"
										/>
										<h3 className="text-card text-text-1">
											{transaction.description}
										</h3>
									</div>

									<dl className="grid gap-s-3 sm:grid-cols-2">
										<div>
											<dt className="text-micro text-text-3">Tipo</dt>
											<dd className="text-small text-text-1">
												{TRANSACTION_TYPE_LABELS[transaction.type]}
											</dd>
										</div>
										<div>
											<dt className="text-micro text-text-3">Fecha</dt>
											<dd className="num text-small text-text-1">
												{formatOccurredAt(transaction.occurredAt)}
											</dd>
										</div>
										<div>
											<dt className="text-micro text-text-3">Cuenta</dt>
											<dd className="text-small text-text-1">
												{accountName(transaction.accountId)}
											</dd>
										</div>
										{transaction.destinationAccountId ? (
											<div>
												<dt className="text-micro text-text-3">
													Cuenta destino
												</dt>
												<dd className="text-small text-text-1">
													{accountName(transaction.destinationAccountId)}
												</dd>
											</div>
										) : null}
										{transaction.categoryId ? (
											<div>
												<dt className="text-micro text-text-3">Categoría</dt>
												<dd className="text-small text-text-1">
													{categoryName(transaction.categoryId)}
												</dd>
											</div>
										) : null}
										{transaction.notes ? (
											<div className="sm:col-span-2">
												<dt className="text-micro text-text-3">Nota</dt>
												<dd className="text-small text-text-1">
													{transaction.notes}
												</dd>
											</div>
										) : null}
										{transaction.reason ? (
											<div className="sm:col-span-2">
												<dt className="text-micro text-text-3">Motivo</dt>
												<dd className="text-small text-text-1">
													{transaction.reason}
												</dd>
											</div>
										) : null}
									</dl>

									<MovementAttachmentsSection transaction={transaction} />
								</>
							) : null}
						</Modal.Body>
						{transaction && canReverseTransaction(transaction) ? (
							<Modal.Footer>
								<Button tone="danger" onClick={() => setReverseOpen(true)}>
									Revertir
								</Button>
							</Modal.Footer>
						) : null}
					</Modal.Dialog>
				</Modal.Container>
			</Modal.Backdrop>

			{transaction ? (
				<ReverseMovementDialog
					transaction={transaction}
					open={reverseOpen}
					onOpenChange={setReverseOpen}
					onReversed={() => onChanged?.()}
				/>
			) : null}
		</>
	);
}
