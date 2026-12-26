"use client";

import { useQuery } from "@tanstack/react-query";

import { getReportCatalog } from "../services/report-service";
import { toReportApiError } from "../utils/reports-api-errors";
import type { ReportApiError, ReportCatalogView } from "../utils/types";

/** Prefijo de caché de reportes; las mutaciones invalidan las exportaciones. */
export const REPORTS_QUERY_KEY = ["reports"] as const;

export const reportsCatalogQueryKey = [
	...REPORTS_QUERY_KEY,
	"catalog",
] as const;

export const reportsExportsQueryKey = [
	...REPORTS_QUERY_KEY,
	"exports",
] as const;

/**
 * Catálogo de reportes (`GET /api/v1/reports/catalog`) sobre TanStack Query.
 * Sin reintentos: un 401/403 no se arregla repitiendo la petición.
 */
export function useReportCatalog() {
	return useQuery<ReportCatalogView, ReportApiError>({
		queryKey: reportsCatalogQueryKey,
		queryFn: async () => {
			try {
				return await getReportCatalog();
			} catch (error) {
				throw toReportApiError(error);
			}
		},
		retry: false,
	});
}
