import { describe, expect, test } from "vitest";

import { BUSY_REASON, DEFAULT_VALUES } from "./constants";

describe("DEFAULT_VALUES", () => {
	test("arranca el formulario vacío y sin los términos aceptados", () => {
		expect(DEFAULT_VALUES).toEqual({
			fullName: "",
			email: "",
			password: "",
			confirmPassword: "",
			acceptedTerms: false,
		});
	});

	test("trae una entrada por cada campo del formulario, ni más ni menos", () => {
		expect(Object.keys(DEFAULT_VALUES).sort()).toEqual([
			"acceptedTerms",
			"confirmPassword",
			"email",
			"fullName",
			"password",
		]);
	});
});

describe("BUSY_REASON", () => {
	test("es una sola frase que explica por qué los campos están deshabilitados", () => {
		expect(BUSY_REASON).toBe(BUSY_REASON.trim());
		expect(BUSY_REASON).not.toMatch(/[\r\n]/);
		expect(BUSY_REASON.endsWith(".")).toBe(true);
		expect(BUSY_REASON).toMatch(/deshabilitad/i);
	});
});
