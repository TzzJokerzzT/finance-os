"use client";

import { Money } from "@/src/components/ui";

import { formatMetricLabel, formatReportCellValue } from "../utils/format";
import type { ReportPreviewView } from "../utils/types";

export interface ReportPreviewProps {
	preview: ReportPreviewView;
}

/**
 * Contenido de la vista previa del servidor (S4): título, metadatos,
 * filtros aplicados, totales por moneda y secciones con filas de muestra. Los
 * totales se muestran tal cual los calcula el servidor.
 */
export function ReportPreview({ preview }: ReportPreviewProps) {
	return (
		<div className="flex flex-col gap-s-4">
			<div>
				<h2 className="text-card text-text-1">{preview.title}</h2>
				<div className="mt-1.5 flex flex-wrap items-center gap-s-2 text-body text-text-2">
					{preview.period ? <span>{preview.period.label}</span> : null}
					{preview.asOf ? (
						<span>{`Fecha de corte: ${preview.asOf.slice(0, 10)}`}</span>
					) : null}
					{preview.year !== null ? <span>{`Año: ${preview.year}`}</span> : null}
					<span>{`${preview.rowCount} filas`}</span>
					<span>{`máximo ${preview.maxRows} filas`}</span>
				</div>
			</div>

			{preview.exceedsLimit ? (
				<div
					role="alert"
					className="rounded-input border border-danger/40 bg-danger/8 px-s-3 py-s-2 text-small text-danger"
				>
					{preview.limitMessage ??
						"La consulta supera el límite máximo de filas permitido. Reduce el rango o aplica más filtros antes de exportar."}
				</div>
			) : null}

			<section className="flex flex-col gap-s-2">
				<h3 className="text-micro text-text-3">Filtros aplicados</h3>
				{preview.appliedFilters.length === 0 ? (
					<p className="text-small text-text-2">Sin filtros aplicados.</p>
				) : (
					<ul className="flex flex-wrap gap-s-2">
						{preview.appliedFilters.map((filter) => (
							<li
								key={filter.key}
								className="rounded-pill border border-border bg-surface-2 px-s-2 py-[3px] text-micro text-text-2"
							>
								{`${filter.label}: ${filter.value}`}
							</li>
						))}
					</ul>
				)}
			</section>

			<section className="flex flex-col gap-s-2">
				<h3 className="text-micro text-text-3">Totales por moneda</h3>
				{preview.totalsByCurrency.length === 0 ? (
					<p className="text-small text-text-2">Sin totales por moneda.</p>
				) : (
					<ul className="grid gap-s-3 sm:grid-cols-2">
						{preview.totalsByCurrency.map((total) => (
							<li
								key={total.currency}
								className="rounded-input border border-border bg-surface-2 p-s-3"
							>
								<p className="text-small font-medium text-text-1">
									{total.currency}
								</p>
								<dl className="mt-1.5 grid gap-1">
									{Object.entries(total.metrics).map(([key, value]) => (
										<div
											key={key}
											className="flex items-center justify-between gap-s-2 text-small"
										>
											<dt className="text-text-2">{formatMetricLabel(key)}</dt>
											<dd>
												<Money value={value} />
											</dd>
										</div>
									))}
								</dl>
							</li>
						))}
					</ul>
				)}
			</section>

			{preview.sections.length === 0 ? (
				<p className="text-small text-text-2">
					Este reporte no tiene secciones para mostrar.
				</p>
			) : (
				preview.sections.map((section) => (
					<section key={section.key} className="flex flex-col gap-s-2">
						<div className="flex flex-wrap items-baseline justify-between gap-s-2">
							<h3 className="text-small font-medium text-text-1">
								{section.title}
							</h3>
							<span className="text-micro text-text-3">
								{`${section.rowCount} filas`}
							</span>
						</div>
						<div className="overflow-x-auto">
							<table aria-label={section.title} className="w-full text-small">
								<thead>
									<tr className="border-b border-border text-left text-text-3">
										{section.columns.map((column) => (
											<th
												key={column.key}
												scope="col"
												className={`py-s-2 pr-s-3 font-medium ${
													column.align === "right" ? "text-right" : ""
												}`}
											>
												{column.header}
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{section.sampleRows.length === 0 ? (
										<tr>
											<td
												colSpan={Math.max(section.columns.length, 1)}
												className="py-s-2 text-text-2"
											>
												Sin filas para mostrar.
											</td>
										</tr>
									) : (
										section.sampleRows.map((row) => (
											<tr
												key={`${section.key}-${JSON.stringify(row)}`}
												className="border-b border-border last:border-b-0"
											>
												{section.columns.map((column) => (
													<td
														key={column.key}
														className={`py-s-2 pr-s-3 ${
															column.align === "right" ? "num text-right" : ""
														}`}
													>
														{formatReportCellValue(row[column.key], column)}
													</td>
												))}
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					</section>
				))
			)}
		</div>
	);
}
