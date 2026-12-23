"use client";

import { useQuery } from "@tanstack/react-query";

import { getDebtAmortization } from "../services/debt-service";
import { toDebtApiError } from "../utils/debt-api-errors";
import type { AmortizationScheduleView, DebtApiError } from "../utils/types";
import { debtAmortizationQueryKey } from "./use-debts";

/** Tabla de amortización (`GET /api/v1/debts/{id}/amortization`). */
export function useDebtAmortization(id: string | null | undefined) {
	return useQuery<AmortizationScheduleView, DebtApiError>({
		queryKey: debtAmortizationQueryKey(id ?? ""),
		queryFn: async () => {
			if (!id) {
				throw toDebtApiError(new Error("No se indicó la deuda a consultar."));
			}

			try {
				return await getDebtAmortization(id);
			} catch (error) {
				throw toDebtApiError(error);
			}
		},
		enabled: Boolean(id),
		retry: false,
	});
}
