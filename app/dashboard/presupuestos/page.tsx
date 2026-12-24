import type { Metadata } from "next";

import BudgetsView from "@/src/view/budgets-view";

export const metadata: Metadata = {
	title: "Presupuestos",
	description:
		"Presupuestos por categoría, progreso de consumo y comparación con el gasto real.",
};

export default function PresupuestosPage() {
	return <BudgetsView />;
}
