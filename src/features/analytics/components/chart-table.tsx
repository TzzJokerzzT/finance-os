"use client";

import type { ReactNode } from "react";

export interface ChartTableColumn {
	key: string;
	label: string;
	align?: "left" | "right";
}

export interface ChartTableRow {
	id: string;
	cells: Record<string, ReactNode>;
}

/**
 * Alternativa tabular accesible de una visualización: misma información que la
 * gráfica, con encabezados y caption visibles (S4).
 */
export function ChartTable({
	caption,
	columns,
	rows,
}: {
	caption: string;
	columns: readonly ChartTableColumn[];
	rows: readonly ChartTableRow[];
}) {
	return (
		<div className="overflow-x-auto">
			<table className="w-full border-collapse text-small">
				<caption className="pb-s-2 text-left text-micro text-text-3">
					{caption}
				</caption>
				<thead>
					<tr className="border-b border-border text-left text-micro text-text-3">
						{columns.map((column) => (
							<th
								key={column.key}
								scope="col"
								className={`py-s-2 pr-s-3 font-medium ${
									column.align === "right" ? "text-right" : "text-left"
								}`}
							>
								{column.label}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.id} className="border-b border-border last:border-b-0">
							{columns.map((column) => (
								<td
									key={column.key}
									className={`py-s-2 pr-s-3 text-text-1 ${
										column.align === "right" ? "text-right" : "text-left"
									}`}
								>
									{row.cells[column.key]}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
