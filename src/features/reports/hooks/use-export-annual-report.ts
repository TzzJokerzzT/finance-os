"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { exportAnnualReport } from "../services/report-service";
import { toReportApiError } from "../utils/reports-api-errors";
import type {
	AnnualReportExportPayload,
	ReportApiError,
	ReportExportCreatedView,
} from "../utils/types";
import { reportsExportsQueryKey } from "./use-report-catalog";

/**
 * Genera el reporte anual consolidado (`POST /api/v1/reports/annual/export`) y
 * refresca el historial de exportaciones.
 */
export function useExportAnnualReport() {
	const queryClient = useQueryClient();

	return useMutation<
		ReportExportCreatedView,
		ReportApiError,
		AnnualReportExportPayload
	>({
		mutationFn: async (payload) => {
			try {
				return await exportAnnualReport(payload);
			} catch (error) {
				throw toReportApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: reportsExportsQueryKey }),
	});
}
