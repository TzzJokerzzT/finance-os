import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { BUDGET_PROGRESS_FIXTURE } from "../utils/test-fixtures";
import type { BudgetProgressView } from "../utils/types";
import { BudgetTable } from "./budget-table";

const CATEGORIES = [
	{ id: "cat_vivienda", name: "Vivienda" },
	{ id: "cat_ocio", name: "Ocio" },
	{ id: "cat_alimentacion", name: "Alimentación" },
];

const ITEMS: BudgetProgressView[] = [
	{
		...BUDGET_PROGRESS_FIXTURE,
		id: "bud_vivienda",
		categoryId: "cat_vivienda",
		name: "Vivienda",
		limitAmount: 2000000,
		rolloverAmount: 0,
		effectiveLimit: 2000000,
		spentAmount: 1850000,
		remainingAmount: 150000,
		usagePercent: 92.5,
		healthStatus: "WARNING",
		rolloverEnabled: false,
	},
	{
		...BUDGET_PROGRESS_FIXTURE,
		id: "bud_ocio",
		categoryId: "cat_ocio",
		name: "Ocio",
		limitAmount: 350000,
		rolloverAmount: 0,
		effectiveLimit: 350000,
		spentAmount: 410000,
		remainingAmount: -60000,
		usagePercent: 117.14,
		healthStatus: "EXCEEDED",
		rolloverEnabled: false,
	},
	{
		...BUDGET_PROGRESS_FIXTURE,
		id: "bud_alimentacion",
		categoryId: "cat_alimentacion",
		name: "Alimentación",
		limitAmount: 1600000,
		rolloverAmount: 0,
		effectiveLimit: 1600000,
		spentAmount: 1240000,
		remainingAmount: 360000,
		usagePercent: 77.5,
		healthStatus: "ON_TRACK",
		rolloverEnabled: false,
	},
];

function rowFor(name: string): HTMLTableRowElement {
	const row = screen.getByRole("row", { name: new RegExp(name) });

	return row as HTMLTableRowElement;
}

describe("BudgetTable (S1, S2, S4, S9)", () => {
	test("muestra columnas, estado con texto, progreso accesible, saldo restante y total del periodo", () => {
		render(<BudgetTable items={ITEMS} categories={CATEGORIES} />);

		for (const header of [
			"Categoría",
			"Gastado",
			"Asignado",
			"Progreso",
			"Estado",
		]) {
			expect(screen.getByRole("columnheader", { name: header })).toBeVisible();
		}

		const vivienda = rowFor("Vivienda");
		expect(within(vivienda).getByText("alerta")).toBeVisible();
		expect(within(vivienda).getByText("quedan $150.000")).toBeVisible();
		expect(within(vivienda).getByText("93 %")).toBeVisible();
		expect(
			within(vivienda).getByText("Proyección al cierre: $900.000"),
		).toBeVisible();

		const progressbar = within(vivienda).getByRole("progressbar");
		expect(progressbar).toHaveAttribute("aria-valuenow", "93");
		expect(progressbar).toHaveAttribute("aria-valuemin", "0");
		expect(progressbar).toHaveAttribute("aria-valuemax", "100");
		expect(progressbar).toHaveAccessibleName(/Vivienda.*en alerta/i);

		const ocio = rowFor("Ocio");
		expect(within(ocio).getByText("excedido")).toBeVisible();
		expect(within(ocio).getByText("$60.000 por encima")).toBeVisible();

		const alimentacion = rowFor("Alimentación");
		expect(within(alimentacion).getByText("en curso")).toBeVisible();

		const total = screen.getByRole("row", { name: /Total del periodo/ });
		expect(within(total).getByText("$3.500.000")).toBeVisible();
		expect(within(total).getByText("$3.950.000")).toBeVisible();
	});

	test("muestra el desglose de arrastre en la fila y lo oculta sin arrastre", () => {
		const withRollover: BudgetProgressView[] = [
			{
				...ITEMS[0],
				limitAmount: 1500000,
				rolloverAmount: 250000,
				effectiveLimit: 1750000,
				rolloverEnabled: true,
			},
			ITEMS[2],
		];

		render(<BudgetTable items={withRollover} categories={CATEGORIES} />);

		const vivienda = rowFor("Vivienda");
		expect(within(vivienda).getByText("Límite base: $1.500.000")).toBeVisible();
		expect(within(vivienda).getByText("Arrastre: $250.000")).toBeVisible();
		expect(
			within(vivienda).getByText("Total disponible: $1.750.000"),
		).toBeVisible();

		const alimentacion = rowFor("Alimentación");
		expect(within(alimentacion).queryByText(/Arrastre/)).toBeNull();
		expect(
			within(alimentacion).getByText("Límite base: $1.600.000"),
		).toBeVisible();
		expect(
			within(alimentacion).getByText("Total disponible: $1.600.000"),
		).toBeVisible();
	});

	test("expone Editar y Archivar por fila", async () => {
		const onEdit = vi.fn();
		const onArchive = vi.fn();
		const user = userEvent.setup();

		render(
			<BudgetTable
				items={ITEMS}
				categories={CATEGORIES}
				onEdit={onEdit}
				onArchive={onArchive}
			/>,
		);

		const vivienda = rowFor("Vivienda");
		await user.click(within(vivienda).getByRole("button", { name: "Editar" }));
		expect(onEdit).toHaveBeenCalledWith(ITEMS[0]);

		await user.click(
			within(vivienda).getByRole("button", { name: "Archivar" }),
		);
		expect(onArchive).toHaveBeenCalledWith(ITEMS[0]);
	});
});
