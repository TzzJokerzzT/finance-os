"use client";

import { useQuery } from "@tanstack/react-query";

import { getTransaction } from "../services/transaction-service";
import { toTransactionApiError } from "../utils/transaction-api-errors";
import type { Transaction, TransactionApiError } from "../utils/types";
import { transactionDetailQueryKey } from "./use-transactions";

/**
 * Detalle de un movimiento (`GET /api/v1/transactions/{id}`).
 *
 * Acepta un id nulo para que el diálogo de detalle pueda montarse cerrado sin
 * disparar una petición hasta que haya un movimiento seleccionado.
 */
export function useTransaction(id: string | null | undefined) {
	return useQuery<Transaction, TransactionApiError>({
		queryKey: transactionDetailQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toTransactionApiError(
					new Error("No se indicó el movimiento a consultar."),
				);
			}

			try {
				return await getTransaction(id);
			} catch (error) {
				throw toTransactionApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
