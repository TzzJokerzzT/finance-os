import { describe, expect, test } from "vitest";

import { PASSWORD_MIN_LENGTH } from "./register-schema";
import { passwordStrength } from "./validation";

describe("passwordStrength", () => {
	test("no evalúa un campo vacío", () => {
		expect(passwordStrength("")).toBeNull();
	});

	test(`menos de ${PASSWORD_MIN_LENGTH} caracteres siempre es débil, aunque mezcle clases`, () => {
		expect(passwordStrength("Abc1")).toBe("weak");
		expect(passwordStrength("Abcdef1")).toBe("weak");
	});

	test("clasifica por longitud y variedad de caracteres", () => {
		expect(passwordStrength("abcdefghij")).toBe("weak");
		expect(passwordStrength("Abcdefghij")).toBe("fair");
		expect(passwordStrength("Abcdefghij1")).toBe("fair");
		expect(passwordStrength("Abcdefghij12")).toBe("strong");
		expect(passwordStrength("abcdefghij1!")).toBe("strong");
	});
});
