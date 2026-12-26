import type { Metadata } from "next";

import DashboardView from "@/src/view/dashboard-view";

export const metadata: Metadata = {
	title: "Panel",
	description:
		"Resumen financiero del periodo: KPIs por moneda, transacciones recientes y alertas.",
};

export default function DashboardPage() {
	return <DashboardView />;
}
