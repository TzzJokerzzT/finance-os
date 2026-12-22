import type { Metadata } from "next";

import { Panel, PanelLabel } from "@/src/components/ui";

export const metadata: Metadata = {
	title: "Panel",
};

export default function DashboardPage() {
	return (
		<Panel as="section">
			<PanelLabel>Panel</PanelLabel>
			<p className="text-body text-text-2">
				Esta ruta es la base donde vivirán las features de FinanceOS.
			</p>
		</Panel>
	);
}
