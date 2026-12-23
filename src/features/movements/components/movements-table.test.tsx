import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import type { Transaction } from "../utils/types";
import { MovementsTable } from "./movements-table";

const REVERSED: Transaction = {
	...TRANSACTION_FIXTURE,
	id: "txn_original",
	reversedAt: "2025-01-02T00:00:00.000Z",
};

const REVERSAL: Transaction = {
	...TRANSACTION_FIXTURE,
	id: "txn_reversal",
	type: "REVERSAL",
	reversalOfId: REVERSED.id,
	description: "Reversión de compra",
};

describe("MovementsTable", () => {
	test("muestra las columnas de S9, resuelve nombres y marca la fila revertida", async () => {
		const onSelect = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<MovementsTable
				transactions={[REVERSED, REVERSAL]}
				accounts={[{ id: "acc_1", name: "Ahorro principal" }]}
				categories={[{ id: "cat_1", name: "Alimentación" }]}
				onSelect={onSelect}
			/>,
		);

		for (const column of [
			"Fecha",
			"Descripción",
			"Categoría",
			"Cuenta",
			"Estado",
			"Monto",
		]) {
			expect(screen.getByRole("columnheader", { name: column })).toBeVisible();
		}

		const reversedButton = screen.getByRole("button", {
			name: TRANSACTION_FIXTURE.description,
		});
		const reversedRow = reversedButton.closest("tr");

		if (!reversedRow) {
			throw new Error("La fila revertida debe existir");
		}

		expect(within(reversedRow).getByText("Revertida")).toBeVisible();
		expect(within(reversedRow).getByText("Ahorro principal")).toBeVisible();
		expect(within(reversedRow).getByText("Alimentación")).toBeVisible();

		const reversalButton = screen.getByRole("button", {
			name: REVERSAL.description,
		});
		const reversalRow = reversalButton.closest("tr");

		if (!reversalRow) {
			throw new Error("La fila de reversión debe existir");
		}

		expect(within(reversalRow).getByText("Reversión")).toBeVisible();

		await user.click(reversedButton);
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenCalledWith(REVERSED);
	});
});
