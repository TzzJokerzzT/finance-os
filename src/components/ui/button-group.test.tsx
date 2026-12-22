import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { Button } from "./button";
import { ButtonGroup, ButtonGroupSeparator } from "./button-group";

describe("ButtonGroup", () => {
	test("agrupa botones bajo un grupo accesible", () => {
		render(
			<ButtonGroup aria-label="Alineación">
				<Button>Izquierda</Button>
				<Button>Centro</Button>
			</ButtonGroup>,
		);

		expect(
			screen.getByRole("group", { name: "Alineación" }),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Izquierda" })).toBeVisible();
		expect(screen.getByRole("button", { name: "Centro" })).toBeVisible();
	});

	test("en horizontal redondea solo los extremos del grupo", () => {
		render(
			<ButtonGroup>
				<Button>Uno</Button>
				<Button>Dos</Button>
			</ButtonGroup>,
		);

		const group = screen.getByRole("group");

		expect(group).toHaveClass("button-group--horizontal");
		expect(group).toHaveClass("[&_.button]:rounded-none");
		expect(group).toHaveClass("[&_.button:first-child]:rounded-s-input");
		expect(group).toHaveClass("[&_.button:last-child]:rounded-e-input");
	});

	test("en vertical redondea arriba y abajo y apila", () => {
		render(
			<ButtonGroup orientation="vertical" aria-label="Vertical">
				<Button>Uno</Button>
				<Button>Dos</Button>
			</ButtonGroup>,
		);

		const group = screen.getByRole("group", { name: "Vertical" });

		expect(group).toHaveClass("button-group--vertical");
		expect(group).toHaveClass("[&_.button:first-child]:rounded-t-input");
		expect(group).toHaveClass("[&_.button:last-child]:rounded-b-input");
	});

	test("fullWidth añade la clase de ancho completo", () => {
		render(
			<ButtonGroup fullWidth>
				<Button>Uno</Button>
			</ButtonGroup>,
		);

		expect(screen.getByRole("group")).toHaveClass("button-group--full-width");
	});

	test("el separador es decorativo y conserva su slot de HeroUI", () => {
		const { container } = render(
			<ButtonGroup>
				<Button>Uno</Button>
				<Button>
					<ButtonGroupSeparator />
					Dos
				</Button>
			</ButtonGroup>,
		);

		const separator = container.querySelector(
			'[data-slot="button-group-separator"]',
		);

		expect(separator).not.toBeNull();
		expect(separator).toHaveAttribute("aria-hidden", "true");
	});
});
