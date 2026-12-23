import type { InferInput } from "valibot";

import type { registerSchema } from "./register-schema";

/**
 * Fuerza de la contraseña · función pura, sin React y sin estado.
 *
 * Las reglas viven en `register-schema.ts`; aquí solo se mide qué tan lejos está
 * la contraseña escrita. El medidor es textual (débil / aceptable / fuerte) y
 * nunca comunica el estado solo con color.
 */

export type RegisterValues = InferInput<typeof registerSchema>;

export type PasswordStrength = "weak" | "fair" | "strong";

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
