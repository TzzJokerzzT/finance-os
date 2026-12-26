import type { Metadata } from "next";

import AnalyticsView from "@/src/view/analytics-view";

export const metadata: Metadata = {
	title: "Analítica",
	description:
		"Visualizaciones de flujo mensual, categorías, patrimonio, ahorro, comparación y gastos inusuales.",
};

export default function AnaliticaPage() {
	return <AnalyticsView />;
}
