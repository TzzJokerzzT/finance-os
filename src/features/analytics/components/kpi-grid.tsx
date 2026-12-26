"use client";

import { Money, Panel } from "@/src/components/ui";

import type { CurrencyKpiView } from "../utils/types";

const KPI_ROWS: ReadonlyArray<{
	key: keyof CurrencyKpiView;
	label: string;
}> = [
	{ key: "netWorth", label: "Patrimonio neto" },
	{ key: "availableBalance", label: "Saldo disponible" },
	{ key: "income", label: "Ingresos" },
	{ key: "expenses", label: "Gastos" },
	{ key: "netFlow", label: "Flujo neto" },
	{ key: "totalDebt", label: "Deuda total" },
	{ key: "accumulatedSavings", label: "Ahorro acumulado" },
];

/** KPIs por moneda con los valores ya calculados por el backend (S3). */
export function KpiGrid({ kpis }: { kpis: readonly CurrencyKpiView[] }) {
	return (
		<section
			aria-label="Indicadores por moneda"
			className="grid gap-s-4 md:grid-cols-2"
		>
			{kpis.map((kpi) => (
				<Panel as="article" key={kpi.currency}>
					<h3 className="text-card text-text-1">{`Moneda ${kpi.currency}`}</h3>
					<dl className="mt-s-3 grid grid-cols-2 gap-s-3">
						{KPI_ROWS.map((row) => (
							<div key={row.key}>
								<dt className="text-micro text-text-3">{row.label}</dt>
								<dd className="mt-0.5 text-body">
									<Money value={kpi[row.key] as number} />
								</dd>
							</div>
						))}
					</dl>
				</Panel>
			))}
		</section>
	);
}
