import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { BUDGET_PROGRESS_FIXTURE } from "../utils/test-fixtures";
import type { BudgetProgressView } from "../utils/types";
import { BudgetComparison } from "./budget-comparison";

const CATEGORIES = [
	{ id: "cat_vivienda", name: "Vivienda" },
	{ id: "cat_ocio", name: "Ocio" },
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
];

describe("BudgetComparison (S2, S6)", () => {
	test("compara asignado contra gastado real con columnas y diferencia", () => {
		render(<BudgetComparison items={ITEMS} categories={CATEGORIES} />);

		expect(
			screen.getByRole("heading", {
				name: "Comparación presupuesto vs real",
			}),
		).toBeVisible();

		for (const header of ["Categoría", "Asignado", "Gastado", "Diferencia"]) {
			expect(screen.getByRole("columnheader", { name: header })).toBeVisible();
		}

		const vivienda = screen.getByRole("row", { name: /Vivienda/ });
		expect(within(vivienda).getByText("$2.000.000")).toBeVisible();
		expect(within(vivienda).getByText("$1.850.000")).toBeVisible();
		expect(within(vivienda).getByText("$150.000")).toBeVisible();

		const ocio = screen.getByRole("row", { name: /Ocio/ });
		expect(within(ocio).getByText("$350.000")).toBeVisible();
		expect(within(ocio).getByText("$410.000")).toBeVisible();
		expect(within(ocio).getByText("−$60.000")).toBeVisible();
	});
});
