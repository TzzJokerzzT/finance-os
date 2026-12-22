import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { Select } from "./select";

const OPTIONS = [
	{ id: "month", label: "Este mes" },
	{ id: "prev", label: "Mes anterior" },
] as const;

describe("Select", () => {
	test("muestra la etiqueta y permite elegir una opción", async () => {
		const onValueChange = vi.fn();
		const user = userEvent.setup();

		render(
			<Select
				label="Periodo"
				placeholder="Elige un periodo"
				options={OPTIONS}
				onValueChange={onValueChange}
			/>,
		);

		expect(screen.getByText("Periodo")).toBeVisible();

		await user.click(screen.getByRole("button", { name: /Periodo/ }));
		await user.click(
			await screen.findByRole("option", { name: "Mes anterior" }),
		);

		expect(onValueChange).toHaveBeenCalledWith("prev");
	});

	test("con error muestra el mensaje y oculta la ayuda", () => {
		render(
			<Select
				label="Cuenta"
				options={OPTIONS}
				hint="Elige una cuenta"
				error="Debes elegir una cuenta."
			/>,
		);

		expect(screen.getByText("Debes elegir una cuenta.")).toBeVisible();
		expect(screen.queryByText("Elige una cuenta")).toBeNull();
	});

	test("muestra la ayuda y el motivo cuando está deshabilitado", () => {
		render(
			<Select
				label="Cuenta"
				options={OPTIONS}
				hint="Elige una cuenta"
				isDisabled
				disabledReason="Los campos están deshabilitados mientras se envía."
			/>,
		);

		expect(screen.getByText("Elige una cuenta")).toBeVisible();
		expect(
			screen.getByText("Los campos están deshabilitados mientras se envía."),
		).toBeVisible();
		expect(screen.getByRole("button", { name: /Cuenta/ })).toBeDisabled();
	});
});
