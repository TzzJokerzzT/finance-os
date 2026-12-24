"use client";

import { useQuery } from "@tanstack/react-query";

import { listDebtPayments } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type { DebtApiError, DebtPaymentListData } from "../utils/types";
import { debtPaymentsQueryKey } from "./use-debts";

/** Historial de pagos (`GET /api/v1/debts/{id}/payments`). */
export function useDebtPayments(id: string | null | undefined) {
	return useQuery<DebtPaymentListData, DebtApiError>({
		queryKey: debtPaymentsQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toDebtApiError(new Error("No se indicó la deuda a consultar."));
			}

			try {
				return await listDebtPayments(id);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
