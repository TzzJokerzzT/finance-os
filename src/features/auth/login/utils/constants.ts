import type { LoginField, LoginValues } from "./types";

export const DEFAULT_VALUES: LoginValues = {
	email: "",
	password: "",
};

export const FIELD_ALIASES: Record<string, LoginField> = {
	email: "email",
	password: "password",
};
