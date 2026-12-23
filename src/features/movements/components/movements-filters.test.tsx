import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { MovementsFilters } from "./movements-filters";

const VALUES = {
	search: "",
	type: "",
	accountId: "",
	categoryId: "",
	from: "",
	to: "",
	sortBy: "occurredAt",
	sortDir: "desc",
};

describe("MovementsFilters", () => {
	test("muestra los filtros de S9 y emite los cambios de cada control", async () => {
		const onChange = vi.fn();
		const onClear = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<MovementsFilters
				values={VALUES}
				accounts={[{ id: "acc_1", label: "Ahorro principal" }]}
				categories={[{ id: "cat_1", label: "Alimentación" }]}
				onChange={onChange}
				onClear={onClear}
			/>,
		);

		expect(screen.getByLabelText("Buscar")).toBeVisible();
		expect(screen.getByRole("button", { name: /Tipo/ })).toHaveTextContent(
			"Todos los tipos",
		);
		expect(screen.getByRole("button", { name: /Cuenta/ })).toHaveTextContent(
			"Todas las cuentas",
		);
		expect(screen.getByRole("button", { name: /Categoría/ })).toHaveTextContent(
			"Todas las categorías",
		);
		expect(screen.getByLabelText("Desde")).toBeVisible();
		expect(screen.getByLabelText("Hasta")).toBeVisible();

		await user.type(screen.getByLabelText("Buscar"), "mercado");
		expect(onChange).toHaveBeenLastCalledWith({ search: "mercado" });

		await user.click(screen.getByRole("button", { name: /Tipo/ }));
		expect(
			await screen.findByRole("option", { name: "Ingreso" }),
		).toBeVisible();
		expect(screen.getByRole("option", { name: "Gasto" })).toBeVisible();
		expect(screen.getByRole("option", { name: "Transferencia" })).toBeVisible();
		expect(screen.getByRole("option", { name: "Ajuste" })).toBeVisible();
		await user.click(screen.getByRole("option", { name: "Gasto" }));
		expect(onChange).toHaveBeenLastCalledWith({ type: "EXPENSE" });

		await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
		expect(onClear).toHaveBeenCalledTimes(1);
	});
});
