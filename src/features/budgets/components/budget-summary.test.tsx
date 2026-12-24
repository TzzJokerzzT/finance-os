import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { BUDGET_PROGRESS_FIXTURE } from "../utils/test-fixtures";
import type { BudgetProgressView } from "../utils/types";
import { BudgetSummary } from "./budget-summary";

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
		effectiveLimit: 2000000,
		spentAmount: 1850000,
		remainingAmount: 150000,
		usagePercent: 92.5,
		healthStatus: "WARNING",
	},
	{
		...BUDGET_PROGRESS_FIXTURE,
		id: "bud_ocio",
		categoryId: "cat_ocio",
		name: "Ocio",
		limitAmount: 350000,
		effectiveLimit: 350000,
		spentAmount: 410000,
		remainingAmount: -60000,
		usagePercent: 117.14,
		healthStatus: "EXCEEDED",
	},
	{
		...BUDGET_PROGRESS_FIXTURE,
		id: "bud_alimentacion",
		categoryId: "cat_alimentacion",
		name: "Alimentación",
		limitAmount: 1600000,
		effectiveLimit: 1600000,
		spentAmount: 1240000,
		remainingAmount: 360000,
		usagePercent: 77.5,
		healthStatus: "ON_TRACK",
	},
];

describe("BudgetSummary (S1, S2, S9)", () => {
	test("muestra asignado del mes, gastado, disponible, alertas y excedidos", () => {
		render(
			<BudgetSummary
				items={ITEMS}
				monthLabel="noviembre de 2026"
				categories={CATEGORIES}
			/>,
		);

		expect(screen.getByText("Asignado en noviembre de 2026")).toBeVisible();
		expect(screen.getByText("$3.950.000")).toBeVisible();

		expect(screen.getByText("Gastado")).toBeVisible();
		expect(screen.getByText("$3.500.000")).toBeVisible();
		expect(screen.getByText("89 % de lo asignado")).toBeVisible();

		expect(screen.getByText("Disponible")).toBeVisible();
		expect(screen.getByText("$450.000")).toBeVisible();
		expect(screen.getByText("11 % del asignado")).toBeVisible();

		expect(screen.getByText("En alerta")).toBeVisible();
		expect(screen.getByText("Vivienda")).toBeVisible();
		expect(screen.getByText("Excedido")).toBeVisible();
		expect(screen.getByText("Ocio · $60.000 por encima")).toBeVisible();
		expect(screen.getAllByText("1 categoría")).toHaveLength(2);
	});
});
