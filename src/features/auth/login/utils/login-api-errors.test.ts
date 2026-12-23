import { mapLoginApiError } from "./login-api-errors";
// @ts-expect-error — bun:test no trae tipos en este repositorio.
import { describe, expect, test } from "bun:test";

describe("mapLoginApiError", () => {
	test("sin mensaje del backend usa un texto de inicio de sesión", () => {
		expect(mapLoginApiError({}).message).toBe(
			"No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo.",
		);
	});

	test("un cuerpo que no es objeto usa el mismo texto de inicio de sesión", () => {
		expect(mapLoginApiError("error de proxy").message).toBe(
			"No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo.",
		);
	});
});
