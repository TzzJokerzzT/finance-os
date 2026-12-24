import { httpClient } from "@/src/services/http/client";

import type {
	AttachmentDownloadData,
	AttachmentUploadIntentData,
	AttachmentUploadIntentPayload,
	TransactionAttachmentView,
} from "../utils/types";

/**
 * Servicios de adjuntos de movimientos (S1–S4): el backend entrega una URL
 * prefirmada (`uploadUrl`) para subir el archivo directo al almacenamiento y
 * después se confirma. Los errores de axios se dejan pasar para que los hooks
 * los normalicen en español.
 */

export const TRANSACTIONS_ENDPOINT = "/api/v1/transactions";

export const ATTACHMENTS_MESSAGES = {
	uploadFailed: "No pudimos subir el archivo. Inténtalo de nuevo.",
} as const;

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function attachmentsPath(transactionId: string): string {
	return `${TRANSACTIONS_ENDPOINT}/${encodeURIComponent(transactionId)}/attachments`;
}

function attachmentPath(transactionId: string, attachmentId: string): string {
	return `${attachmentsPath(transactionId)}/${encodeURIComponent(attachmentId)}`;
}

function isHttpUrl(value: string): boolean {
	try {
		const url = new URL(value);

		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
}

/** `POST /api/v1/transactions/{id}/attachments/upload-intent` (S1). */
export async function requestUploadIntent(
	transactionId: string,
	payload: AttachmentUploadIntentPayload,
): Promise<AttachmentUploadIntentData> {
	const { data } = await httpClient.post<
		ApiEnvelope<AttachmentUploadIntentData>
	>(`${attachmentsPath(transactionId)}/upload-intent`, payload);

	return data.data;
}

/**
 * `PUT` directo del archivo a la URL prefirmada del almacenamiento (S1).
 *
 * No usa `httpClient` (cabecera JSON fija): usa `fetch` con el `File` como
 * cuerpo y las cabeceras exigidas por la firma. Solo acepta `http(s)`.
 */
export async function uploadAttachmentContent(
	uploadUrl: string,
	file: File,
	requiredHeaders: Record<string, string>,
): Promise<void> {
	if (!isHttpUrl(uploadUrl)) {
		throw new Error(ATTACHMENTS_MESSAGES.uploadFailed);
	}

	const headers: Record<string, string> = { ...requiredHeaders };
	if (
		!Object.keys(headers).some((name) => name.toLowerCase() === "content-type")
	) {
		headers["Content-Type"] = file.type || "application/octet-stream";
	}

	let response: Response;
	try {
		response = await fetch(uploadUrl, {
			method: "PUT",
			headers,
			body: file,
		});
	} catch {
		throw new Error(ATTACHMENTS_MESSAGES.uploadFailed);
	}

	if (!response.ok) {
		throw new Error(ATTACHMENTS_MESSAGES.uploadFailed);
	}
}

/** `POST /api/v1/transactions/{id}/attachments/{attachmentId}/confirm` (S1). */
export async function confirmAttachment(
	transactionId: string,
	attachmentId: string,
): Promise<TransactionAttachmentView> {
	const { data } = await httpClient.post<
		ApiEnvelope<TransactionAttachmentView>
	>(`${attachmentPath(transactionId, attachmentId)}/confirm`);

	return data.data;
}

/** `GET /api/v1/transactions/{id}/attachments` (S2). */
export async function listAttachments(
	transactionId: string,
): Promise<TransactionAttachmentView[]> {
	const { data } = await httpClient.get<
		ApiEnvelope<TransactionAttachmentView[]>
	>(attachmentsPath(transactionId));

	return data.data;
}

/** `GET /api/v1/transactions/{id}/attachments/{attachmentId}/download` (S3). */
export async function getAttachmentDownloadUrl(
	transactionId: string,
	attachmentId: string,
): Promise<AttachmentDownloadData> {
	const { data } = await httpClient.get<ApiEnvelope<AttachmentDownloadData>>(
		`${attachmentPath(transactionId, attachmentId)}/download`,
	);

	return data.data;
}

/** `DELETE /api/v1/transactions/{id}/attachments/{attachmentId}` (S4). */
export async function deleteAttachment(
	transactionId: string,
	attachmentId: string,
): Promise<void> {
	await httpClient.delete(attachmentPath(transactionId, attachmentId));
}
