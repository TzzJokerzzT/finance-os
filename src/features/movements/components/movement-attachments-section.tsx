"use client";

import { useRef, useState } from "react";
import { Alert } from "@heroui/react";

import { Button } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { attachmentsQueryKey, useAttachments } from "../hooks/use-attachments";
import { useDeleteAttachment } from "../hooks/use-delete-attachment";
import { useDownloadAttachment } from "../hooks/use-download-attachment";
import { useUploadAttachment } from "../hooks/use-upload-attachment";
import {
	ATTACHMENT_ACCEPT_ATTRIBUTE,
	ATTACHMENT_MESSAGES,
	formatAttachmentSize,
	MAX_ATTACHMENTS_PER_TRANSACTION,
	validateAttachmentFile,
} from "../utils/attachment-validation";
import { TRANSACTION_FALLBACK_MESSAGE } from "../utils/transaction-api-errors";
import type {
	Transaction,
	TransactionAttachmentView,
	TransactionType,
} from "../utils/types";

const ALLOWED_TRANSACTION_TYPES: readonly TransactionType[] = [
	"INCOME",
	"EXPENSE",
	"TRANSFER",
	"ADJUSTMENT",
];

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

const CONTENT_TYPE_LABELS: Record<string, string> = {
	"application/pdf": "PDF",
	"image/jpeg": "JPG",
	"image/png": "PNG",
	"image/webp": "WebP",
};

function formatAttachmentDate(iso: string): string {
	const [year, month, day] = iso.slice(0, 10).split("-");
	const monthLabel = MONTHS[Number(month) - 1];

	if (!year || !monthLabel || !day) {
		return iso;
	}

	return `${Number(day)} ${monthLabel} ${year}`;
}

function contentTypeLabel(contentType: string): string {
	return CONTENT_TYPE_LABELS[contentType.toLowerCase()] ?? contentType;
}

function isHttpUrl(value: string): boolean {
	try {
		const url = new URL(value);

		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
}

/**
 * Adjuntos de un movimiento (S2–S7): lista, subida en dos pasos con validación
 * cliente, descarga por URL prefirmada y eliminación con confirmación. Los
 * movimientos revertidos o de tipos no permitidos quedan en solo lectura.
 */
export function MovementAttachmentsSection({
	transaction,
}: {
	transaction: Transaction;
}) {
	const attachmentsQuery = useAttachments(transaction.id);
	const uploadMutation = useUploadAttachment();
	const deleteMutation = useDeleteAttachment();
	const downloadMutation = useDownloadAttachment();
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [error, setError] = useState<string | null>(null);
	const [confirmingId, setConfirmingId] = useState<string | null>(null);

	const attachments = attachmentsQuery.data ?? [];
	const limitReached = attachments.length >= MAX_ATTACHMENTS_PER_TRANSACTION;
	const isReversed = Boolean(transaction.reversedAt);
	const typeAllowed = ALLOWED_TRANSACTION_TYPES.includes(transaction.type);
	const canAttach = typeAllowed && !isReversed;
	const isUploading = uploadMutation.isPending;

	const handleFileChange = async (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		const file = event.target.files?.[0];
		event.target.value = "";

		if (!file || isUploading) {
			return;
		}

		const validation = await validateAttachmentFile(file, {
			existingCount: attachments.length,
		});

		if (validation) {
			setError(validation.message);
			return;
		}

		setError(null);
		uploadMutation.mutate(
			{ transactionId: transaction.id, file },
			{
				onSuccess: () => {
					showToast("Adjunto agregado correctamente", "success");
				},
				onError: (uploadError) => {
					setError(uploadError.message ?? TRANSACTION_FALLBACK_MESSAGE);
				},
			},
		);
	};

	const handleDownload = (attachment: TransactionAttachmentView) => {
		setError(null);
		downloadMutation.mutate(
			{ transactionId: transaction.id, attachmentId: attachment.id },
			{
				onSuccess: (data) => {
					if (!isHttpUrl(data.downloadUrl)) {
						setError(ATTACHMENT_MESSAGES.invalidDownloadUrl);
						return;
					}

					void window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
				},
				onError: (downloadError) => {
					setError(downloadError.message ?? TRANSACTION_FALLBACK_MESSAGE);
				},
			},
		);
	};

	const handleConfirmDelete = (attachment: TransactionAttachmentView) => {
		setError(null);
		deleteMutation.mutate(
			{ transactionId: transaction.id, attachmentId: attachment.id },
			{
				onSuccess: () => {
					setConfirmingId(null);
					showToast("Adjunto eliminado correctamente", "success");
				},
				onError: (deleteError) => {
					setConfirmingId(null);
					setError(deleteError.message ?? TRANSACTION_FALLBACK_MESSAGE);
				},
			},
		);
	};

	return (
		<section
			className="flex flex-col gap-s-3"
			aria-label="Adjuntos del movimiento"
			data-query-key={attachmentsQueryKey(transaction.id).join(":")}
		>
			<div className="flex flex-wrap items-center justify-between gap-s-2">
				<h3 className="text-small text-text-1">
					Adjuntos ({attachments.length} / {MAX_ATTACHMENTS_PER_TRANSACTION})
				</h3>
				{canAttach ? (
					<>
						<input
							ref={fileInputRef}
							type="file"
							className="sr-only"
							aria-label="Adjuntar archivo"
							accept={ATTACHMENT_ACCEPT_ATTRIBUTE}
							onChange={(event) => void handleFileChange(event)}
							disabled={isUploading || limitReached}
						/>
						<Button
							tone="secondary"
							onClick={() => fileInputRef.current?.click()}
							isDisabled={isUploading || limitReached}
						>
							{isUploading ? "Subiendo…" : "Adjuntar archivo"}
						</Button>
					</>
				) : null}
			</div>

			{isReversed ? (
				<Alert status="accent">
					<Alert.Indicator />
					<Alert.Content>
						<Alert.Title>
							El movimiento está revertido: sus adjuntos son de solo lectura.
						</Alert.Title>
					</Alert.Content>
				</Alert>
			) : null}

			{!typeAllowed ? (
				<Alert status="accent">
					<Alert.Indicator />
					<Alert.Content>
						<Alert.Title>Este movimiento no admite adjuntos.</Alert.Title>
					</Alert.Content>
				</Alert>
			) : null}

			{error ? (
				<Alert status="danger">
					<Alert.Indicator />
					<Alert.Content>
						<Alert.Title>{error}</Alert.Title>
					</Alert.Content>
				</Alert>
			) : null}

			{attachmentsQuery.isPending ? (
				<output className="block text-body text-text-2">
					Cargando adjuntos…
				</output>
			) : attachmentsQuery.isError ? (
				<div className="flex flex-col items-start gap-s-2">
					<p className="text-small text-text-2">
						{attachmentsQuery.error.message}
					</p>
					<Button
						tone="secondary"
						onClick={() => void attachmentsQuery.refetch()}
					>
						Reintentar adjuntos
					</Button>
				</div>
			) : attachments.length === 0 ? (
				typeAllowed ? (
					<p className="text-small text-text-2">Sin archivos adjuntos.</p>
				) : null
			) : (
				<ul className="flex flex-col gap-s-3">
					{attachments.map((attachment) => (
						<li key={attachment.id} className="flex flex-col gap-s-2">
							<div className="flex flex-wrap items-start justify-between gap-s-2">
								<div className="flex flex-col gap-s-1">
									<span className="text-small text-text-1">
										{attachment.originalFilename}
									</span>
									<span className="text-micro text-text-3">
										{formatAttachmentSize(attachment.sizeBytes)} ·{" "}
										{contentTypeLabel(attachment.contentType)}
									</span>
									<span className="text-micro text-text-3">
										{attachment.uploadedBy?.displayName ?? "Sin autor"}
									</span>
									<span className="text-micro text-text-3">
										{formatAttachmentDate(attachment.createdAt)}
									</span>
								</div>
								<div className="flex flex-wrap items-center gap-s-2">
									<Button
										tone="secondary"
										aria-label={`Descargar ${attachment.originalFilename}`}
										isDisabled={downloadMutation.isPending}
										onClick={() => handleDownload(attachment)}
									>
										Descargar
									</Button>
									{canAttach && attachment.canDelete ? (
										confirmingId === attachment.id ? (
											<>
												<Button
													tone="danger"
													isDisabled={deleteMutation.isPending}
													onClick={() => handleConfirmDelete(attachment)}
												>
													Confirmar eliminación
												</Button>
												<Button
													tone="secondary"
													onClick={() => setConfirmingId(null)}
												>
													Cancelar
												</Button>
											</>
										) : (
											<Button
												tone="danger"
												aria-label={`Eliminar ${attachment.originalFilename}`}
												onClick={() => setConfirmingId(attachment.id)}
											>
												Eliminar
											</Button>
										)
									) : null}
								</div>
							</div>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
