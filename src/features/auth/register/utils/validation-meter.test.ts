import { describe, expect, test } from "vitest";

import { PASSWORD_STRENGTH_LABEL, PASSWORD_STRENGTH_LEVEL } from "./constants";
import type { PasswordStrength } from "./types";

const STRENGTHS: PasswordStrength[] = ["weak", "fair", "strong"];

describe("medidor de contraseña", () => {
	test("cada tramo tiene su propia etiqueta visible, nunca solo color", () => {
		expect(Object.keys(PASSWORD_STRENGTH_LABEL).sort()).toEqual(
			[...STRENGTHS].sort(),
		);

		for (const strength of STRENGTHS) {
			expect(PASSWORD_STRENGTH_LABEL[strength]).toMatch(/\S/);
		}

		const labels = STRENGTHS.map(
			(strength) => PASSWORD_STRENGTH_LABEL[strength],
		);
		expect(new Set(labels).size).toBe(STRENGTHS.length);
	});

	test("los niveles llenan el medidor en orden: débil, aceptable y fuerte", () => {
		expect(PASSWORD_STRENGTH_LEVEL.weak).toBeLessThan(
			PASSWORD_STRENGTH_LEVEL.fair,
		);
		expect(PASSWORD_STRENGTH_LEVEL.fair).toBeLessThan(
			PASSWORD_STRENGTH_LEVEL.strong,
		);
		expect(
			STRENGTHS.map((strength) => PASSWORD_STRENGTH_LEVEL[strength]).sort(),
		).toEqual([1, 2, 3]);
	});
});
