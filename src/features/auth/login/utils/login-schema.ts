import * as v from "valibot";

const emailSchema = v.pipe(
	v.string("Escribe tu correo."),
	v.trim(),
	v.nonEmpty("Escribe tu correo."),
	v.email(
		"Escribe un correo con formato válido, por ejemplo nombre@dominio.co.",
	),
);

const passwordSchema = v.pipe(
	v.string("Escribe tu contraseña."),
	v.nonEmpty("Escribe tu contraseña."),
);

export const loginSchema = v.pipe(
	v.object({
		email: emailSchema,
		password: passwordSchema,
	}),
);
