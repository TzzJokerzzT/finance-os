"use client";

import { useMutation } from "@tanstack/react-query";

import { getAttachmentDownloadUrl } from "../services/attachment-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	AttachmentDownloadData,
	TransactionApiError,
} from "../utils/types";

export interface DownloadAttachmentVariables {
	transactionId: string;
	attachmentId: string;
}

/** Obtiene la URL prefirmada de descarga del adjunto (S3). */
export function useDownloadAttachment() {
	return useMutation<
		AttachmentDownloadData,
		TransactionApiError,
		DownloadAttachmentVariables
	>({
		networkMode: "always",
		mutationFn: async ({ transactionId, attachmentId }) => {
			try {
				return await getAttachmentDownloadUrl(transactionId, attachmentId);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
	});
}
