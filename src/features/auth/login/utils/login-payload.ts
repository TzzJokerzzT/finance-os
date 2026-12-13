import type { LoginPayload, LoginValues } from "./types";

export function toLoginPayload(values: LoginValues): LoginPayload {
	return {
		email: values.email,
		password: values.password,
	};
}
