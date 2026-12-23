import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { NotFoundView } from "./not-found-view";

describe("NotFoundView", () => {
	test("muestra el encabezado, el título, la explicación y el enlace al panel", () => {
		render(<NotFoundView />);

		expect(screen.getByText("404")).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Página no encontrada" }),
		).toBeVisible();
		expect(
			screen.getByText("La ruta que buscas no existe o cambió de lugar."),
		).toBeVisible();

		const link = screen.getByRole("link", { name: "Volver al panel" });
		expect(link).toHaveAttribute("href", "/dashboard");
	});
});
