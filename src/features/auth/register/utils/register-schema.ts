import * as v from "valibot";

/**
 * Schema de registro: la única fuente de las reglas y de los mensajes que el
 * formulario muestra. `validation.ts` solo conserva lo que no es validación
 * (el medidor de fuerza de la contraseña).
 *
 * Las contraseñas no se recortan: se validan exactamente como se escriben, para
 * que el valor guardado coincida con el que la persona usará para entrar.
 */

export const FULL_NAME_MIN_LENGTH = 3;
export const FULL_NAME_MAX_LENGTH = 150;
export const EMAIL_MAX_LENGTH = 150;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 50;

const fullNameSchema = v.pipe(
	v.string("Escribe tu nombre completo."),
	v.trim(),
	v.nonEmpty("Escribe tu nombre completo."),
	v.minLength(
		FULL_NAME_MIN_LENGTH,
		`El nombre completo debe tener al menos ${FULL_NAME_MIN_LENGTH} caracteres.`,
	),
	v.maxLength(
		FULL_NAME_MAX_LENGTH,
		`El nombre completo no puede superar los ${FULL_NAME_MAX_LENGTH} caracteres.`,
	),
);

const emailSchema = v.pipe(
	v.string("Escribe tu correo."),
	v.trim(),
	v.nonEmpty("Escribe tu correo."),
	v.email(
		"Escribe un correo con formato válido, por ejemplo nombre@dominio.co.",
	),
	v.maxLength(
		EMAIL_MAX_LENGTH,
		`El correo no puede superar los ${EMAIL_MAX_LENGTH} caracteres.`,
	),
);

const passwordSchema = v.pipe(
	v.string("Escribe tu contraseña."),
	v.nonEmpty("Escribe tu contraseña."),
	v.minLength(
		PASSWORD_MIN_LENGTH,
		`La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
	),
	v.maxLength(
		PASSWORD_MAX_LENGTH,
		`La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`,
	),
	v.regex(/[a-z]/, "La contraseña debe incluir una letra minúscula."),
	v.regex(/[A-Z]/, "La contraseña debe incluir una letra mayúscula."),
	v.regex(/[0-9]/, "La contraseña debe incluir un número."),
	v.regex(/[^A-Za-z0-9]/, "La contraseña debe incluir un carácter especial."),
);

const confirmPasswordSchema = v.pipe(
	v.string("Confirma tu contraseña."),
	v.nonEmpty("Confirma tu contraseña."),
);

const acceptedTermsSchema = v.pipe(
	v.boolean("Debes aceptar los términos y la política de datos."),
	v.check(
		(accepted: boolean) => accepted,
		"Debes aceptar los términos y la política de datos.",
	),
);

/**
 * La confirmación se compara fuera del objeto: `partialCheck` solo recibe los
 * campos hermanos cuando se evalúa sobre el objeto completo, y `forward` ancla
 * el error al campo de confirmación para que el formulario lo muestre ahí.
 */
export const registerSchema = v.pipe(
	v.object({
		fullName: fullNameSchema,
		email: emailSchema,
		password: passwordSchema,
		confirmPassword: confirmPasswordSchema,
		acceptedTerms: acceptedTermsSchema,
	}),
	v.forward(
		v.partialCheck(
			[["password"], ["confirmPassword"]],
			(input) => input.password === input.confirmPassword,
			"Las contraseñas no coinciden.",
		),
		["confirmPassword"],
	),
);
