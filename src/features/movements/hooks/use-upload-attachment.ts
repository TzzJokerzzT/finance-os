"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
	confirmAttachment,
	requestUploadIntent,
	uploadAttachmentContent,
} from "../services/attachment-service";
import type { AllowedAttachmentContentType } from "../utils/attachment-validation";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	TransactionApiError,
	TransactionAttachmentView,
} from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

export interface UploadAttachmentVariables {
	transactionId: string;
	file: File;
}

/**
 * Subida en dos pasos (S1): pide la intención de subida, hace el `PUT` directo
 * a la URL prefirmada y confirma el adjunto. Invalida los movimientos para
 * refrescar el detalle y los contadores.
 */
export function useUploadAttachment() {
	const queryClient = useQueryClient();

	return useMutation<
		TransactionAttachmentView,
		TransactionApiError,
		UploadAttachmentVariables
	>({
		networkMode: "always",
		mutationFn: async ({ transactionId, file }) => {
			try {
				const intent = await requestUploadIntent(transactionId, {
					filename: file.name,
					contentType: file.type.toLowerCase() as AllowedAttachmentContentType,
					sizeBytes: file.size,
				});

				await uploadAttachmentContent(
					intent.uploadUrl,
					file,
					intent.requiredHeaders,
				);

				return await confirmAttachment(transactionId, intent.attachmentId);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: TRANSACTIONS_QUERY_KEY });
		},
	});
}
