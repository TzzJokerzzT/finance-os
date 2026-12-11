import { describe, expect, test } from "vitest";

import { mapRegisterApiError, REGISTER_FIELDS } from "./register-api-errors";

describe("mapRegisterApiError · claves del backend", () => {
	test("acepta las claves en snake_case además de las camelCase", () => {
		const result = mapRegisterApiError({
			errors: {
				display_name: "El nombre es obligatorio.",
				confirm_password: "Las contraseñas no coinciden.",
				accepted_terms: "Debes aceptar los términos.",
			},
		});

		expect(result.fieldErrors).toEqual({
			fullName: "El nombre es obligatorio.",
			confirmPassword: "Las contraseñas no coinciden.",
			acceptedTerms: "Debes aceptar los términos.",
		});
		expect(result.message).toBeUndefined();
	});

	test("los cinco campos del formulario reciben su error por su propio nombre", () => {
		for (const field of REGISTER_FIELDS) {
			const result = mapRegisterApiError({
				errors: { [field]: "Mensaje de prueba." },
			});

			expect(result.fieldErrors).toEqual({ [field]: "Mensaje de prueba." });
			expect(result.message).toBeUndefined();
		}
	});
});
