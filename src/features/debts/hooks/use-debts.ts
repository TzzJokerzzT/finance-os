"use client";

import { useQuery } from "@tanstack/react-query";

import { listDebts } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type {
	DebtApiError,
	DebtListData,
	DebtListParams,
} from "../utils/types";

/** Prefijo de caché de deudas; toda mutación lo invalida completo. */
export const DEBTS_QUERY_KEY = ["debts"] as const;

/** Clave del listado de deudas según sus filtros. */
export function debtsListQueryKey(params?: DebtListParams) {
	return [...DEBTS_QUERY_KEY, "list", params ?? {}] as const;
}

/** Clave del detalle de una deuda. */
export function debtDetailQueryKey(id: string) {
	return [...DEBTS_QUERY_KEY, "detail", id] as const;
}

/** Clave del historial de pagos de una deuda. */
export function debtPaymentsQueryKey(id: string) {
	return [...DEBTS_QUERY_KEY, "payments", id] as const;
}

/** Clave de la tabla de amortización de una deuda. */
export function debtAmortizationQueryKey(id: string) {
	return [...DEBTS_QUERY_KEY, "amortization", id] as const;
}

/**
 * Listado de deudas (`GET /api/v1/debts`) sobre TanStack Query.
 *
 * El error queda normalizado en español para que la vista no conozca axios.
 * Sin reintentos: un 401/403 no se arregla repitiendo la petición.
 */
export function useDebts(params?: DebtListParams) {
	return useQuery<DebtListData, DebtApiError>({
		queryKey: debtsListQueryKey(params),
		queryFn: async () => {
			try {
				return await listDebts(params);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
		retry: false,
	});
}
