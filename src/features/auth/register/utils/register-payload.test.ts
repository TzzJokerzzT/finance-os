import { describe, expect, test } from "vitest";

import { toRegisterPayload } from "./register-payload";

const VALUES = {
	fullName: "Ana Pérez",
	email: "ana@dominio.com",
	password: "Abcdefghij1!",
	confirmPassword: "Abcdefghij1!",
	acceptedTerms: true,
};

describe("toRegisterPayload", () => {
	test("envía exactamente displayName, email y password", () => {
		const payload = toRegisterPayload(VALUES);

		expect(payload).toEqual({
			displayName: "Ana Pérez",
			email: "ana@dominio.com",
			password: "Abcdefghij1!",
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
