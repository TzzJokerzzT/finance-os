import type { Metadata } from "next";

import GoalsView from "@/src/view/goals-view";

export const metadata: Metadata = {
	title: "Metas de ahorro",
	description:
		"Metas de ahorro con progreso, aporte mensual sugerido e historial de aportes.",
};

export default function MetasPage() {
	return <GoalsView />;
}
