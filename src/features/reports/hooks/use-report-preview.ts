"use client";

import { useQuery } from "@tanstack/react-query";

import { previewReport } from "../services/report-service";
import { toReportApiError } from "../utils/reports-api-errors";
import type {
	ReportApiError,
	ReportFiltersPayload,
	ReportPreviewView,
} from "../utils/types";
import { REPORTS_QUERY_KEY } from "./use-report-catalog";

export function reportPreviewQueryKey(payload: ReportFiltersPayload | null) {
	return [...REPORTS_QUERY_KEY, "preview", payload ?? null] as const;
}

/**
 * Vista previa (`POST /api/v1/reports/preview`) modelada como consulta por
 * payload: cambia con el tipo de reporte y los filtros, y el resultado queda en
 * caché. Si el payload es nulo no consulta.
 */
export function useReportPreview(payload: ReportFiltersPayload | null) {
	return useQuery<ReportPreviewView, ReportApiError>({
		queryKey: reportPreviewQueryKey(payload),
		queryFn: async () => {
			if (!payload) {
				throw new Error("No hay reporte seleccionado para la vista previa.");
			}

			try {
				return await previewReport(payload);
			} catch (error) {
				throw toReportApiError(error);
			}
		},
		enabled: payload !== null,
		retry: false,
	});
}
