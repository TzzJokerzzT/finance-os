import * as v from "valibot";

import { validateEmail, validatePassword } from "./validation";

const emailSchema = v.pipe(
	v.string("Escribe tu correo."),
	v.trim(),
	v.check(
		(value) => validateEmail(value) === undefined,
		(issue) => validateEmail(String(issue.input)) ?? "Escribe tu correo.",
	),
);

const passwordSchema = v.pipe(
	v.string("Escribe tu contraseña."),
	v.check(
		(value) => validatePassword(value) === undefined,
		(issue) =>
			validatePassword(String(issue.input)) ?? "Escribe tu contraseña.",
	),
);

export const loginSchema = v.pipe(
	v.object({
		email: emailSchema,
		password: passwordSchema,
	}),
);
