"use client";

import { useState } from "react";
import { AlertDialog } from "@heroui/react";

import { Badge, Button, Money, Panel } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { usePublishTransaction } from "../hooks/use-publish-transaction";
import { useTransactions } from "../hooks/use-transactions";
import { TRANSACTION_TYPE_LABELS } from "../utils/constants";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type { Transaction } from "../utils/types";

const PUBLISH_SUCCESS_MESSAGE = "Movimiento publicado correctamente";
const PUBLISH_ERROR_FALLBACK_MESSAGE =
	"No pudimos publicar el borrador. Inténtalo de nuevo.";
const LIST_ERROR_FALLBACK_MESSAGE = "No pudimos cargar los borradores.";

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

/** Fecha visible del diseño: `28 nov 2026`, sin depender de la zona horaria. */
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
 * Borradores de movimientos (S6): lista los borradores del workspace con
 * edición y publicación. Publicar exige confirmación explícita en un diálogo
 * accesible; al confirmar llama a la API, avisa del resultado e invalida el
 * listado.
 */
export function DraftsPanel({
	onEdit,
	onChanged,
}: {
	onEdit: (transaction: Transaction) => void;
	onChanged?: () => void;
}) {
	const { data, isPending, isError, error, refetch } = useTransactions({
		status: "DRAFT",
		limit: 100,
	});
	const publishTransaction = usePublishTransaction();
	const [publishTarget, setPublishTarget] = useState<Transaction | null>(null);
	const isPublishing = publishTarget !== null && publishTransaction.isPending;
	const items = data?.items ?? [];

	const openPublishDialog = (transaction: Transaction) => {
		setPublishTarget(transaction);
	};

	const closePublishDialog = () => {
		if (!publishTransaction.isPending) {
			setPublishTarget(null);
		}
	};

	const confirmPublish = () => {
		if (!publishTarget || publishTransaction.isPending) {
			return;
		}

		publishTransaction.mutate(publishTarget.id, {
			onSuccess: () => {
				setPublishTarget(null);
				showToast(PUBLISH_SUCCESS_MESSAGE, "success");
				onChanged?.();
			},
			onError: (publishError) => {
				setPublishTarget(null);
				const apiError = toTransactionApiError(publishError);
				showToast(apiError.message ?? PUBLISH_ERROR_FALLBACK_MESSAGE, "error");
			},
		});
	};

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div>
				<h2 className="text-card text-text-1">Borradores</h2>
				<p className="mt-1.5 text-body text-text-2">
					Revisa y publica los movimientos guardados como borrador.
				</p>
			</div>

			{isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						Cargando borradores…
					</output>
				</Panel>
			) : isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						{error?.message ?? LIST_ERROR_FALLBACK_MESSAGE}
					</p>
					<Button onClick={() => void refetch()}>Reintentar</Button>
				</Panel>
			) : items.length === 0 ? (
				<Panel as="section" className="text-center">
					<p className="text-card text-text-1">No hay borradores</p>
					<p className="mt-1.5 text-body text-text-2">
						Los movimientos guardados como borrador aparecen aquí antes de
						publicarse.
					</p>
				</Panel>
			) : (
				<ul className="flex flex-col gap-s-3">
					{items.map((transaction) => (
						<li key={transaction.id}>
							<Panel
								as="article"
								className="flex flex-col gap-s-3 sm:flex-row sm:items-center sm:justify-between"
							>
								<div className="min-w-0">
									<div className="flex flex-wrap items-center gap-s-2">
										<Badge tone="warning">Borrador</Badge>
										<Badge tone="info">
											{TRANSACTION_TYPE_LABELS[transaction.type] ??
												transaction.type}
										</Badge>
									</div>
									<h3 className="mt-2 truncate text-card text-text-1">
										{transaction.description}
									</h3>
									<p className="mt-0.5 text-small text-text-3">
										{formatOccurredAt(transaction.occurredAt)}
									</p>
								</div>

								<div className="flex flex-wrap items-center justify-between gap-s-3 sm:justify-end">
									<Money
										value={transaction.amount}
										className="text-card font-semibold"
									/>
									<div className="flex gap-s-2">
										<Button
											type="button"
											tone="secondary"
											onClick={() => onEdit(transaction)}
										>
											Editar
										</Button>
										<Button
											type="button"
											tone="primary"
											onClick={() => openPublishDialog(transaction)}
										>
											Publicar
										</Button>
									</div>
								</div>
							</Panel>
						</li>
					))}
				</ul>
			)}

			<AlertDialog.Backdrop
				isOpen={publishTarget !== null}
				onOpenChange={(nextOpen) => {
					if (!nextOpen) {
						closePublishDialog();
					}
				}}
			>
				<AlertDialog.Container placement="center">
					<AlertDialog.Dialog className="sm:max-w-[420px]">
						<AlertDialog.Header>
							<AlertDialog.Icon status="warning" />
							<AlertDialog.Heading>Publicar borrador</AlertDialog.Heading>
						</AlertDialog.Header>
						<AlertDialog.Body>
							<p>
								Al publicar «{publishTarget?.description ?? "este movimiento"}»
								, el movimiento se asienta en el libro y deja de ser un
								borrador.
							</p>
						</AlertDialog.Body>
						<AlertDialog.Footer>
							<Button
								type="button"
								tone="secondary"
								onClick={closePublishDialog}
								isDisabled={isPublishing}
							>
								Cancelar
							</Button>
							<Button
								type="button"
								tone="primary"
								onClick={confirmPublish}
								isLoading={isPublishing}
								isDisabled={isPublishing}
							>
								Publicar
							</Button>
						</AlertDialog.Footer>
					</AlertDialog.Dialog>
				</AlertDialog.Container>
			</AlertDialog.Backdrop>
		</Panel>
	);
}
