import type { Metadata } from "next";

import MovementsView from "@/src/view/movements-view";

export const metadata: Metadata = {
	title: "Movimientos",
	description: "Historial de movimientos con filtros, orden y paginación.",
};

export default function MovimientosPage() {
	return <MovementsView />;
}
