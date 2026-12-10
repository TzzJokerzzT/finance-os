import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { PASSWORD_MIN_LENGTH } from "../utils/register-schema";
import { PASSWORD_STRENGTH_LABEL } from "../utils/validation";
import {
	EMPTY_STRENGTH_LABEL,
	PasswordStrengthMeter,
} from "./password-strength";

describe("PasswordStrengthMeter", () => {
	test("sin nada escrito nombra el estado vacío en vez de «débil»", () => {
		render(<PasswordStrengthMeter strength={null} />);

		expect(screen.getByText(EMPTY_STRENGTH_LABEL)).toBeVisible();
		expect(
			screen.queryByText(PASSWORD_STRENGTH_LABEL.weak),
		).not.toBeInTheDocument();
	});

	test.each([
		"weak",
		"fair",
		"strong",
	] as const)("escribe la etiqueta del estado %s para no depender solo del color", (strength) => {
		render(<PasswordStrengthMeter strength={strength} />);

		expect(screen.getByText(PASSWORD_STRENGTH_LABEL[strength])).toBeVisible();
	});

	test("muestra el requisito con el mínimo que aplica el schema", () => {
		render(<PasswordStrengthMeter strength={null} />);

		expect(
			screen.getByText(`Mínimo ${PASSWORD_MIN_LENGTH} caracteres`),
		).toBeVisible();
	});
});
