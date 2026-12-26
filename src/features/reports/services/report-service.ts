import { httpClient } from "@/src/services/http/client";

import type {
	AnnualReportExportPayload,
	ReportCatalogView,
	ReportExportCreatedView,
	ReportExportDownloadView,
	ReportExportHistoryView,
	ReportExportPayload,
	ReportFiltersPayload,
	ReportListExportsParams,
	ReportPreviewView,
} from "../utils/types";

/**
 * Servicios de reportes (S1): solo arman la petición y desempaquetan
 * `data.data`.
 *
 * Los errores de axios se dejan pasar tal cual; traducirlos a mensajes en
 * español es responsabilidad de los hooks.
 */

export const REPORTS_ENDPOINT = "/api/v1/reports";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function exportPath(id: string): string {
	return `${REPORTS_ENDPOINT}/exports/${encodeURIComponent(id)}`;
}

/** `GET /api/v1/reports/catalog`. */
export async function getReportCatalog(): Promise<ReportCatalogView> {
	const { data } = await httpClient.get<ApiEnvelope<ReportCatalogView>>(
		`${REPORTS_ENDPOINT}/catalog`,
	);

	return data.data;
}

/** `POST /api/v1/reports/preview` con `{ reportType, filters }`. */
export async function previewReport(
	payload: ReportFiltersPayload,
): Promise<ReportPreviewView> {
	const { data } = await httpClient.post<ApiEnvelope<ReportPreviewView>>(
		`${REPORTS_ENDPOINT}/preview`,
		payload,
	);

	return data.data;
}

/** `POST /api/v1/reports/export` con `{ reportType, format, filters }`. */
export async function exportReport(
	payload: ReportExportPayload,
): Promise<ReportExportCreatedView> {
	const { data } = await httpClient.post<ApiEnvelope<ReportExportCreatedView>>(
		`${REPORTS_ENDPOINT}/export`,
		payload,
	);

	return data.data;
}

/** `POST /api/v1/reports/annual/export` con `{ year, format, currency? }`. */
export async function exportAnnualReport(
	payload: AnnualReportExportPayload,
): Promise<ReportExportCreatedView> {
	const body: AnnualReportExportPayload = {
		year: payload.year,
		format: payload.format,
		...(payload.currency ? { currency: payload.currency } : {}),
	};
	const { data } = await httpClient.post<ApiEnvelope<ReportExportCreatedView>>(
		`${REPORTS_ENDPOINT}/annual/export`,
		body,
	);

	return data.data;
}

/** `GET /api/v1/reports/exports` con filtros y paginación. */
export async function listReportExports(
	params?: ReportListExportsParams,
): Promise<ReportExportHistoryView> {
	const { data } = await httpClient.get<ApiEnvelope<ReportExportHistoryView>>(
		`${REPORTS_ENDPOINT}/exports`,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/reports/exports/{id}/download`. */
export async function getReportExportDownload(
	id: string,
): Promise<ReportExportDownloadView> {
	const { data } = await httpClient.get<ApiEnvelope<ReportExportDownloadView>>(
		`${exportPath(id)}/download`,
	);

	return data.data;
}

/** `POST /api/v1/reports/exports/{id}/regenerate`. */
export async function regenerateReportExport(
	id: string,
): Promise<ReportExportCreatedView> {
	const { data } = await httpClient.post<ApiEnvelope<ReportExportCreatedView>>(
		`${exportPath(id)}/regenerate`,
	);

	return data.data;
}
