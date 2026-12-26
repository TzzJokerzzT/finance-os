"use client";

import { useState } from "react";

import { Button, Panel, Select, TextField } from "@/src/components/ui";

import { useExportAnnualReport } from "../hooks/use-export-annual-report";
import {
	REPORT_FORMAT_OPTIONS,
	REPORT_YEAR_MAX,
	REPORT_YEAR_MIN,
} from "../utils/constants";
import { formatReportFileSize, openReportDownload } from "../utils/format";
import type { ReportExportFeedback, ReportFormat } from "../utils/types";

const INVALID_YEAR_MESSAGE =
	"El año debe ser un número entero entre 1970 y 2200.";
const INVALID_DOWNLOAD_MESSAGE =
	"El enlace de descarga del reporte no es válido.";
const ANNUAL_FALLBACK_ERROR =
	"No pudimos generar el reporte anual. Inténtalo de nuevo.";

function parseYear(value: string): number | null {
	const trimmed = value.trim();

	if (!/^\d{4}$/.test(trimmed)) {
		return null;
	}

	const parsed = Number.parseInt(trimmed, 10);

	if (
		!Number.isInteger(parsed) ||
		parsed < REPORT_YEAR_MIN ||
		parsed > REPORT_YEAR_MAX
	) {
		return null;
	}

	return parsed;
}

/**
 * Sección propia del reporte anual consolidado (S6): año calendario
 * numérico, formato XLSX/PDF y descarga por URL prefirmada. El nombre del
 * archivo devuelto identifica el año.
 */
export function AnnualReportSection() {
	const [year, setYear] = useState(() => String(new Date().getFullYear()));
	const [format, setFormat] = useState<ReportFormat>("XLSX");
	const [feedback, setFeedback] = useState<ReportExportFeedback | null>(null);
	const annualExport = useExportAnnualReport();

	const handleExport = () => {
		const parsedYear = parseYear(year);

		if (parsedYear === null) {
			setFeedback({ kind: "error", message: INVALID_YEAR_MESSAGE });
			return;
		}

		setFeedback(null);
		annualExport.mutate(
			{ year: parsedYear, format },
			{
				onSuccess: (created) => {
					if (!openReportDownload(created.downloadUrl)) {
						setFeedback({ kind: "error", message: INVALID_DOWNLOAD_MESSAGE });
						return;
					}

					setFeedback({
						kind: "success",
						message: `Reporte anual generado: ${created.filename} · ${created.format} · ${formatReportFileSize(created.sizeBytes)}`,
					});
				},
				onError: (error) => {
					setFeedback({
						kind: "error",
						message: error.message ?? ANNUAL_FALLBACK_ERROR,
					});
				},
			},
		);
	};

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div>
				<h2 className="text-card text-text-1">Reporte anual consolidado</h2>
				<p className="mt-1.5 text-body text-text-2">
					Elige el año calendario y el formato para descargar el consolidado
					anual.
				</p>
			</div>

			<div className="grid gap-s-3 sm:grid-cols-2">
				<TextField
					label="Año"
					name="annualYear"
					inputMode="numeric"
					placeholder="2025"
					value={year}
					onChange={(value) => {
						setYear(value);
						setFeedback(null);
					}}
				/>
				<Select
					label="Formato"
					name="annualFormat"
					options={REPORT_FORMAT_OPTIONS}
					value={format}
					onValueChange={(value) => {
						if (value === "XLSX" || value === "PDF") {
							setFormat(value);
							setFeedback(null);
						}
					}}
				/>
			</div>

			<div className="flex flex-wrap items-center gap-s-3">
				<Button
					type="button"
					onClick={handleExport}
					isLoading={annualExport.isPending}
				>
					Exportar reporte anual
				</Button>
				{feedback ? (
					feedback.kind === "success" ? (
						<output className="text-small text-text-2">
							{feedback.message}
						</output>
					) : (
						<p role="alert" className="text-small text-danger">
							{feedback.message}
						</p>
					)
				) : null}
			</div>
		</Panel>
	);
}
