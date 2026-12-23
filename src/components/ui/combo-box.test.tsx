import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { ComboBox } from "./combo-box";

const OPTIONS = [
	{ id: "food", label: "Alimentación" },
	{ id: "transport", label: "Transporte" },
] as const;

describe("ComboBox", () => {
	test("filtra las opciones al escribir y notifica la selección", async () => {
		const onSelectionChange = vi.fn();
		const user = userEvent.setup();

		render(
			<ComboBox
				label="Categoría"
				placeholder="Busca una categoría"
				options={OPTIONS}
				onSelectionChange={onSelectionChange}
			/>,
		);

		const input = screen.getByRole("combobox", { name: "Categoría" });
		await user.type(input, "ali");

		expect(
			await screen.findByRole("option", { name: "Alimentación" }),
		).toBeVisible();
		expect(screen.queryByRole("option", { name: "Transporte" })).toBeNull();

		await user.click(screen.getByRole("option", { name: "Alimentación" }));
		expect(onSelectionChange).toHaveBeenCalledWith("food");
	});

	test("con error muestra el mensaje y oculta la ayuda", () => {
		render(
			<ComboBox
				label="Categoría"
				options={OPTIONS}
				hint="Elige una categoría"
				error="Debes elegir una categoría."
			/>,
		);

		expect(screen.getByText("Debes elegir una categoría.")).toBeVisible();
		expect(screen.queryByText("Elige una categoría")).toBeNull();
	});

	test("muestra la ayuda y el motivo cuando está deshabilitado", () => {
		render(
			<ComboBox
				label="Categoría"
				options={OPTIONS}
				hint="Elige una categoría"
				isDisabled
				disabledReason="Los campos están deshabilitados mientras se envía."
			/>,
		);

		expect(screen.getByText("Elige una categoría")).toBeVisible();
		expect(
			screen.getByText("Los campos están deshabilitados mientras se envía."),
		).toBeVisible();
		expect(screen.getByRole("combobox", { name: "Categoría" })).toBeDisabled();
	});
});
