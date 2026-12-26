"use client";

import { useEffect, useMemo, useState } from "react";

import { Badge, Button, Panel } from "@/src/components/ui";
import { usePeriod } from "@/src/features/analytics/period/period-context";
import { AnnualReportSection } from "@/src/features/reports/components/annual-report-section";
import { ReportFilters } from "@/src/features/reports/components/report-filters";
import { ReportPreview } from "@/src/features/reports/components/report-preview";
import { ReportTypeList } from "@/src/features/reports/components/report-type-list";
import { useExportReport } from "@/src/features/reports/hooks/use-export-report";
import { useReportCatalog } from "@/src/features/reports/hooks/use-report-catalog";
import { useReportPreview } from "@/src/features/reports/hooks/use-report-preview";
import { DEFAULT_REPORT_FILTER_STATE } from "@/src/features/reports/utils/constants";
import {
	formatReportFileSize,
	openReportDownload,
} from "@/src/features/reports/utils/format";
import { buildReportFilters } from "@/src/features/reports/utils/report-filters";
import type {
	ReportExportFeedback,
	ReportFilterState,
	ReportFormat,
	ReportType,
} from "@/src/features/reports/utils/types";

const INVALID_DOWNLOAD_MESSAGE =
	"El enlace de descarga del reporte no es válido.";
const EXPORT_FALLBACK_ERROR =
	"No pudimos generar el reporte. Inténtalo de nuevo.";
const PREVIEW_FALLBACK_ERROR =
	"No pudimos calcular la vista previa del reporte. Inténtalo de nuevo.";

/**
 * Vista de reportes y exportaciones (S2–S8): catálogo de tipos, filtros
 * derivados de `allowedFilters`, vista previa calculada por el servidor,
 * exportación XLSX/PDF por URL prefirmada y sección del reporte anual.
 */
export default function ReportsView() {
	const { selection } = usePeriod();
	const catalogQuery = useReportCatalog();
	const [selectedType, setSelectedType] = useState<ReportType | null>(null);
	const [filterState, setFilterState] = useState<ReportFilterState>(
		DEFAULT_REPORT_FILTER_STATE,
	);
	const [exportFeedback, setExportFeedback] =
		useState<ReportExportFeedback | null>(null);
	const [exportingFormat, setExportingFormat] = useState<ReportFormat | null>(
		null,
	);

	const catalog = catalogQuery.data;
	const reports = catalog?.reports ?? [];

	useEffect(() => {
		if (reports.length === 0) {
			return;
		}

		if (
			!selectedType ||
			!reports.some((entry) => entry.type === selectedType)
		) {
			setSelectedType(reports[0].type);
		}
	}, [reports, selectedType]);

	const activeEntry =
		reports.find((entry) => entry.type === selectedType) ?? null;

	const filters = useMemo(
		() =>
			activeEntry
				? buildReportFilters(activeEntry.allowedFilters, filterState, selection)
				: null,
		[activeEntry, filterState, selection],
	);

	const previewPayload = useMemo(
		() =>
			activeEntry && filters ? { reportType: activeEntry.type, filters } : null,
		[activeEntry, filters],
	);

	const previewQuery = useReportPreview(previewPayload);
	const exportMutation = useExportReport();

	const handleFilterChange = (patch: Partial<ReportFilterState>) => {
		setFilterState((current) => ({ ...current, ...patch }));
		setExportFeedback(null);
	};

	const handleSelectType = (type: ReportType) => {
		setSelectedType(type);
		setExportFeedback(null);
	};

	const preview = previewQuery.data;
	const exportDisabled =
		!preview ||
		preview.exceedsLimit ||
		previewQuery.isPending ||
		previewQuery.isError ||
		exportMutation.isPending;

	const handleExport = (format: ReportFormat) => {
		if (!activeEntry || !preview || preview.exceedsLimit) {
			return;
		}

		setExportFeedback(null);
		setExportingFormat(format);
		exportMutation.mutate(
			{
				reportType: activeEntry.type,
				format,
				filters: filters ?? {},
			},
			{
				onSuccess: (created) => {
					setExportingFormat(null);

					if (!openReportDownload(created.downloadUrl)) {
						setExportFeedback({
							kind: "error",
							message: INVALID_DOWNLOAD_MESSAGE,
						});
						return;
					}

					setExportFeedback({
						kind: "success",
						message: `Archivo generado: ${created.filename} · ${created.format} · ${formatReportFileSize(created.sizeBytes)}`,
					});
				},
				onError: (error) => {
					setExportingFormat(null);
					setExportFeedback({
						kind: "error",
						message: error.message ?? EXPORT_FALLBACK_ERROR,
					});
				},
			},
		);
	};

	return (
		<section className="flex flex-col gap-s-5">
			<div>
				<h2 className="text-page text-text-1">Reportes y exportaciones</h2>
				<p className="mt-1.5 text-body text-text-2">
					Previsualiza los datos con los filtros permitidos y descarga el
					archivo en Excel o PDF.
				</p>
			</div>

			{catalogQuery.isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						Cargando el catálogo de reportes
					</output>
				</Panel>
			) : catalogQuery.isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<Badge tone="danger">Error</Badge>
					<p className="text-body text-text-2">
						{catalogQuery.error?.message ??
							"No pudimos cargar el catálogo de reportes."}
					</p>
					<Button
						type="button"
						tone="secondary"
						onClick={() => void catalogQuery.refetch()}
					>
						Reintentar
					</Button>
				</Panel>
			) : reports.length === 0 ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						No hay reportes disponibles para exportar.
					</p>
				</Panel>
			) : (
				<div className="grid items-start gap-s-5 lg:grid-cols-[320px_minmax(0,1fr)]">
					<div className="flex flex-col gap-s-4">
						<ReportTypeList
							reports={reports}
							selectedType={selectedType}
							onSelect={handleSelectType}
						/>
						{activeEntry ? (
							<ReportFilters
								entry={activeEntry}
								state={filterState}
								period={selection}
								onChange={handleFilterChange}
							/>
						) : null}
					</div>

					<div className="flex min-w-0 flex-col gap-s-5">
						{previewQuery.isPending ? (
							<Panel as="section">
								<output className="block text-body text-text-2">
									Calculando la vista previa del reporte
								</output>
							</Panel>
						) : previewQuery.isError ? (
							<Panel
								as="section"
								className="flex flex-col items-center gap-s-3 text-center"
							>
								<Badge tone="danger">Error</Badge>
								<p className="text-body text-text-2">
									{previewQuery.error?.message ?? PREVIEW_FALLBACK_ERROR}
								</p>
								<Button
									type="button"
									tone="secondary"
									onClick={() => void previewQuery.refetch()}
								>
									Reintentar
								</Button>
							</Panel>
						) : preview ? (
							<Panel as="section" className="flex flex-col gap-s-4">
								<ReportPreview preview={preview} />

								<div className="flex flex-wrap items-center gap-s-3 border-t border-border pt-s-4">
									<Button
										type="button"
										onClick={() => handleExport("XLSX")}
										isDisabled={exportDisabled}
										isLoading={
											exportMutation.isPending && exportingFormat === "XLSX"
										}
									>
										Exportar Excel
									</Button>
									<Button
										type="button"
										tone="secondary"
										onClick={() => handleExport("PDF")}
										isDisabled={exportDisabled}
										isLoading={
											exportMutation.isPending && exportingFormat === "PDF"
										}
									>
										Exportar PDF
									</Button>
								</div>

								{exportFeedback ? (
									exportFeedback.kind === "success" ? (
										<output className="text-small text-text-2">
											{exportFeedback.message}
										</output>
									) : (
										<p role="alert" className="text-small text-danger">
											{exportFeedback.message}
										</p>
									)
								) : null}
							</Panel>
						) : null}
					</div>
				</div>
			)}

			<AnnualReportSection />
		</section>
	);
}
