import type { Metadata } from "next";

import ReportsView from "@/src/view/reports-view";

export const metadata: Metadata = {
	title: "Reportes",
	description: "Previsualiza y exporta reportes financieros en Excel o PDF.",
};

export default function ReportsPage() {
	return <ReportsView />;
}
