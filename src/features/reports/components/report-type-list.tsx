"use client";

import { Panel } from "@/src/components/ui";

import type { ReportCatalogEntry, ReportType } from "../utils/types";

export interface ReportTypeListProps {
	reports: readonly ReportCatalogEntry[];
	selectedType: ReportType | null;
	onSelect: (type: ReportType) => void;
}

/**
 * Listado de tipos de reporte del catálogo (S2/S3). Cada botón expone su
 * nombre y descripción; el seleccionado se marca con `aria-pressed`.
 */
export function ReportTypeList({
	reports,
	selectedType,
	onSelect,
}: ReportTypeListProps) {
	return (
		<Panel as="section" className="flex flex-col gap-s-3">
			<div>
				<h2 className="text-card text-text-1">Tipo de reporte</h2>
				<p className="mt-1.5 text-body text-text-2">
					Elige el reporte que quieres previsualizar y exportar.
				</p>
			</div>
			<fieldset
				aria-label="Tipo de reporte"
				className="flex flex-col gap-s-1 border-0 p-0"
			>
				{reports.map((entry) => {
					const isSelected = entry.type === selectedType;

					return (
						<button
							key={entry.type}
							type="button"
							aria-pressed={isSelected}
							onClick={() => onSelect(entry.type)}
							className={`flex flex-col gap-0.5 rounded-input border px-s-3 py-s-2 text-left transition-colors ${
								isSelected
									? "border-border bg-surface-2 text-text-1"
									: "border-transparent text-text-2 hover:bg-surface-2 hover:text-text-1"
							}`}
						>
							<span className="text-small font-medium">{entry.name}</span>
							<span className="text-micro text-text-3">
								{entry.description}
							</span>
						</button>
					);
				})}
			</fieldset>
		</Panel>
	);
}
