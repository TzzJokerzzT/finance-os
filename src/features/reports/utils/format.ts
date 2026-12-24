import { formatCop, formatPercent } from "@/src/components/ui";

import { REPORT_METRIC_LABELS } from "./constants";
import type { ReportColumnDefinition, ReportRowValue } from "./types";

/** Solo se permite abrir URLs http(s) devueltas por el backend (S5). */
export function isHttpDownloadUrl(value: string): boolean {
	try {
		const url = new URL(value);

		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/**
 * Abre la URL prefirmada en otra pestaña solo si es http(s). Devuelve `false`
 * cuando la URL no es válida para que la vista muestre un error en español.
 */
export function openReportDownload(url: string): boolean {
	if (!isHttpDownloadUrl(url)) {
		return false;
	}

	if (typeof window === "undefined") {
		return false;
	}

	window.open(url, "_blank", "noopener,noreferrer");

	return true;
}

/** Tamaño legible en español: B, KB o MB con un decimal como máximo. */
export function formatReportFileSize(sizeBytes: number): string {
	if (sizeBytes < 1024) {
		return `${sizeBytes} B`;
	}

	const kilobytes = sizeBytes / 1024;

	if (kilobytes < 1024) {
		return `${kilobytes.toFixed(1).replace(".", ",")} KB`;
	}

	return `${(kilobytes / 1024).toFixed(1).replace(".", ",")} MB`;
}

export function formatMetricLabel(key: string): string {
	const known = REPORT_METRIC_LABELS[key];

	if (known) {
		return known;
	}

	return key
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/^./, (letter) => letter.toUpperCase());
}

export function formatReportCellValue(
	value: ReportRowValue,
	column: ReportColumnDefinition,
): string {
	if (value === null || value === undefined || value === "") {
		return "—";
	}

	if (typeof value === "boolean") {
		return value ? "Sí" : "No";
	}

	if (column.type === "money") {
		const numeric = Number(value);

		return Number.isFinite(numeric) ? formatCop(numeric) : String(value);
	}

	if (column.type === "percent") {
		const numeric = Number(value);

		return Number.isFinite(numeric) ? formatPercent(numeric) : String(value);
	}

	return String(value);
}
