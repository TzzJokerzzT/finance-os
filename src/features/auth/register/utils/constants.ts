import type { RegisterValues } from "./validation";

/** Motivo de los campos deshabilitados: se lee junto al estado de carga. */
export const BUSY_REASON =
	"Los campos están deshabilitados mientras se envía el formulario.";

export const DEFAULT_VALUES: RegisterValues = {
	fullName: "",
	email: "",
	password: "",
	confirmPassword: "",
	acceptedTerms: false,
};
