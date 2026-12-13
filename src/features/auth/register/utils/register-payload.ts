import type { RegisterPayload, RegisterValues } from "./types";

/** Traduce los valores del formulario al contrato de la API (S1). */
export function toRegisterPayload(values: RegisterValues): RegisterPayload {
	return {
		displayName: values.fullName,
		email: values.email,
		password: values.password,
	};
}
