import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { MovementsEmptyState } from "./movements-empty-state";

describe("MovementsEmptyState", () => {
	test("muestra el copy de S9 y Limpiar filtros llama al callback", async () => {
		const onClear = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(<MovementsEmptyState onClear={onClear} />);

		expect(
			screen.getByRole("heading", { name: "Ningún movimiento coincide" }),
		).toBeVisible();
		expect(
			screen.getByText(
				"Los filtros activos no devuelven resultados en el periodo seleccionado. Ajusta el rango de fechas o empieza de nuevo.",
			),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));

		expect(onClear).toHaveBeenCalledTimes(1);
	});
});
