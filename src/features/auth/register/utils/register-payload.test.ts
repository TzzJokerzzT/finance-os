// `bun test` es el único ejecutor disponible sin instalar dependencias.
// @types/bun no está instalado (la tarea prohíbe añadir dependencias), así que
// la siguiente línea se queda sin tipos.

import { toRegisterPayload } from "./register-payload";
// @ts-expect-error — bun:test no trae tipos en este repositorio.
import { describe, expect, test } from "bun:test";

const VALUES = {
	fullName: "Alexis Buelvas",
	email: "alexjesus-4856@hotmail.com",
	password: "Admin123@",
	confirmPassword: "Admin123@",
	acceptedTerms: true,
};

describe("toRegisterPayload", () => {
	test("envía exactamente displayName, email y password", () => {
		const payload = toRegisterPayload(VALUES);

		expect(payload).toEqual({
			displayName: "Alexis Buelvas",
			email: "alexjesus-4856@hotmail.com",
			password: "Admin123@",
		});
		expect(Object.keys(payload).sort()).toEqual([
			"displayName",
			"email",
			"password",
		]);
	});

	test("confirmPassword, acceptedTerms y fullName se quedan en el cliente", () => {
		const payload = toRegisterPayload(VALUES);

		expect(payload).not.toHaveProperty("fullName");
		expect(payload).not.toHaveProperty("confirmPassword");
		expect(payload).not.toHaveProperty("acceptedTerms");
	});

	test("no muta los valores del formulario", () => {
		const values = { ...VALUES };

		toRegisterPayload(values);

		expect(values).toEqual(VALUES);
	});
});
