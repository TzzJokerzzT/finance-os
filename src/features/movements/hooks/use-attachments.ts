"use client";

import { useQuery } from "@tanstack/react-query";

import { listAttachments } from "../services/attachment-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type {
	TransactionApiError,
	TransactionAttachmentView,
} from "../utils/types";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

/** Clave de los adjuntos de un movimiento; cuelga del prefijo de movimientos. */
export function attachmentsQueryKey(transactionId: string) {
	return [...TRANSACTIONS_QUERY_KEY, "attachments", transactionId] as const;
}

/**
 * Adjuntos confirmados de un movimiento
 * (`GET /api/v1/transactions/{id}/attachments`). Sin reintentos: un 404/403 no
 * se arregla repitiendo la petición.
 */
export function useAttachments(transactionId: string | null) {
	return useQuery<TransactionAttachmentView[], TransactionApiError>({
		queryKey: attachmentsQueryKey(transactionId ?? ""),
		queryFn: async () => {
			try {
				return await listAttachments(transactionId as string);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		enabled: Boolean(transactionId),
		retry: false,
	});
}
