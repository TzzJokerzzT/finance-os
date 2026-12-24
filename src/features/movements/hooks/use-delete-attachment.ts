"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deleteAttachment } from "../services/attachment-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type { TransactionApiError } from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

export interface DeleteAttachmentVariables {
	transactionId: string;
	attachmentId: string;
}

/** Elimina un adjunto (S4) e invalida los movimientos para refrescar el detalle. */
export function useDeleteAttachment() {
	const queryClient = useQueryClient();

	return useMutation<void, TransactionApiError, DeleteAttachmentVariables>({
		networkMode: "always",
		mutationFn: async ({ transactionId, attachmentId }) => {
			try {
				await deleteAttachment(transactionId, attachmentId);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: TRANSACTIONS_QUERY_KEY });
		},
	});
}
