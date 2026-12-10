import type { RegisterValues } from "./validation";

/**
 * Cuerpo exacto que espera la API al registrar una cuenta.
 *
 * `confirmPassword` y `acceptedTerms` son acuerdos del cliente: el backend no
 * los conoce y nunca se envían. La forma ya viene validada y recortada por
 * `registerSchema`, así que aquí no se vuelve a validar nada.
 */
export interface RegisterPayload {
	displayName: string;
	email: string;
	password: string;
}

/** Traduce los valores del formulario al contrato de la API (S1). */
export function toRegisterPayload(values: RegisterValues): RegisterPayload {
	return {
		displayName: values.fullName,
		email: values.email,
		password: values.password,
	};
}
