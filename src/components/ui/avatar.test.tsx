import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { Avatar } from "./avatar";

describe("Avatar", () => {
	test("muestra las iniciales del nombre cuando no hay imagen", () => {
		render(<Avatar name="Ana Pérez" />);

		expect(screen.getByText("AP")).toBeVisible();
	});

	test("con onClick se convierte en un botón accesible y clicable", async () => {
		const onClick = vi.fn();
		const user = userEvent.setup();

		render(<Avatar name="Ana Pérez" onClick={onClick} />);

		const button = screen.getByRole("button", { name: "Ana Pérez" });
		expect(button).toHaveAttribute("type", "button");

		await user.click(button);
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	test("el botón admite un nombre accesible distinto", () => {
		render(
			<Avatar
				name="Ana Pérez"
				label="Cuenta de Ana Pérez"
				onClick={() => {
					// Acción de ejemplo.
				}}
			/>,
		);

		expect(
			screen.getByRole("button", { name: "Cuenta de Ana Pérez" }),
		).toBeInTheDocument();
	});

	test("sin onClick no es interactivo y no expone rol de botón", () => {
		render(<Avatar name="Ana Pérez" />);

		expect(screen.queryByRole("button")).toBeNull();
	});

	test("declara el hover en el botón para las variantes interactivas", () => {
		render(
			<Avatar
				name="Ana Pérez"
				onClick={() => {
					// Acción de ejemplo.
				}}
			/>,
		);

		expect(screen.getByRole("button")).toHaveClass("hover:ring-2");
	});

	test("con src mantiene las iniciales como respaldo mientras la imagen carga", () => {
		// HeroUI solo pinta `Avatar.Image` cuando la imagen termina de cargar; en
		// jsdom ninguna imagen carga, así que se ve el respaldo.
		render(
			<Avatar
				name="Ana Pérez"
				src="https://img.ejemplo.invalid/ana.png"
				alt="Foto de Ana Pérez"
			/>,
		);

		expect(screen.getByText("AP")).toBeVisible();
	});
});
