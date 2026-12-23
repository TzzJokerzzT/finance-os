import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { BudgetRollover } from "./budget-rollover";

describe("BudgetRollover (S4, S8)", () => {
	test("distingue límite base, arrastre y total disponible cuando hay arrastre", () => {
		render(
			<BudgetRollover
				limitAmount={1500000}
				rolloverAmount={250000}
				effectiveLimit={1750000}
			/>,
		);

		expect(screen.getByText("Límite base: $1.500.000")).toBeVisible();
		expect(screen.getByText("Arrastre: $250.000")).toBeVisible();
		expect(screen.getByText("Total disponible: $1.750.000")).toBeVisible();
	});

	test("sin arrastre muestra solo base y total, sin etiqueta de arrastre", () => {
		render(
			<BudgetRollover
				limitAmount={1500000}
				rolloverAmount={0}
				effectiveLimit={1500000}
			/>,
		);

		expect(screen.getByText("Límite base: $1.500.000")).toBeVisible();
		expect(screen.getByText("Total disponible: $1.500.000")).toBeVisible();
		expect(screen.queryByText(/Arrastre/)).toBeNull();
	});
});
