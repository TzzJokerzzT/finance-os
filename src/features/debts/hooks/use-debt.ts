"use client";

import { useQuery } from "@tanstack/react-query";

import { getDebt } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type { DebtApiError, DebtView } from "../utils/types";
import { debtDetailQueryKey } from "./use-debts";

/**
 * Detalle de una deuda (`GET /api/v1/debts/{id}`).
 *
 * Acepta un id nulo para montar el detalle cerrado sin disparar la petición
 * hasta que haya una deuda seleccionada.
 */
export function useDebt(id: string | null | undefined) {
	return useQuery<DebtView, DebtApiError>({
		queryKey: debtDetailQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toDebtApiError(new Error("No se indicó la deuda a consultar."));
			}

			try {
				return await getDebt(id);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
