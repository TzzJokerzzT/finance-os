"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { exportReport } from "../services/report-service";
import { toReportApiError } from "../utils/reports-api-errors";
import type {
	ReportApiError,
	ReportExportCreatedView,
	ReportExportPayload,
} from "../utils/types";
import { reportsExportsQueryKey } from "./use-report-catalog";

/** Genera un reporte (`POST /api/v1/reports/export`) y refresca el historial. */
export function useExportReport() {
	const queryClient = useQueryClient();

	return useMutation<
		ReportExportCreatedView,
		ReportApiError,
		ReportExportPayload
	>({
		mutationFn: async (payload) => {
			try {
				return await exportReport(payload);
			} catch (error) {
				throw toReportApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: reportsExportsQueryKey }),
	});
}
