import { describe, expect, test } from "vitest";

import { classes } from "./classes";

describe("classes", () => {
	test("une las clases con un solo espacio y en el orden recibido", () => {
		expect(classes("flex", "items-center", "gap-2")).toBe(
			"flex items-center gap-2",
		);
	});

	test("descarta null, undefined, false y la cadena vacía", () => {
		expect(classes("flex", null, undefined, false, "", "gap-2")).toBe(
			"flex gap-2",
		);
	});

	test("sin clases utilizables devuelve una cadena vacía", () => {
		expect(classes()).toBe("");
		expect(classes(null, undefined, false, "")).toBe("");
	});

	test("no combina clases en conflicto: el tamaño y el color sobreviven juntos", () => {
		expect(classes("text-display-micro", "text-text-1")).toBe(
			"text-display-micro text-text-1",
		);
	});
});
