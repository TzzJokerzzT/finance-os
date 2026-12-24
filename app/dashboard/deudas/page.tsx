import type { Metadata } from "next";

import DebtsView from "@/src/view/debts-view";

export const metadata: Metadata = {
	title: "Deudas y créditos",
	description:
		"Resumen de obligaciones, créditos registrados y avance del plan de pagos.",
};

export default function DeudasPage() {
	return <DebtsView />;
}
