"use client";

import { Button, Panel } from "@/src/components/ui";

export interface MovementsEmptyStateProps {
	onClear: () => void;
}

/**
 * Estado vacío del historial (S9): explica que los filtros activos no
 * devuelven resultados y permite limpiarlos en un clic.
 */
export function MovementsEmptyState({ onClear }: MovementsEmptyStateProps) {
	return (
		<Panel
			as="section"
			className="flex flex-col items-center gap-s-3 py-s-8 text-center"
		>
			<h3 className="text-card text-text-1">Ningún movimiento coincide</h3>
			<p className="max-w-md text-body text-text-2">
				Los filtros activos no devuelven resultados en el periodo seleccionado.
				Ajusta el rango de fechas o empieza de nuevo.
			</p>
			<Button type="button" tone="secondary" onClick={onClear}>
				Limpiar filtros
			</Button>
		</Panel>
	);
}
