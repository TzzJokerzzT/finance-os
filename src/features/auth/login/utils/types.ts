import type { InferInput } from "valibot";

import type { loginSchema } from "./login-schema";

/** Campos del formulario que pueden recibir un error del backend. */
export const LOGIN_FIELDS = ["email", "password"] as const;

export type LoginField = (typeof LOGIN_FIELDS)[number];

export type LoginFieldErrors = Partial<Record<LoginField, string>>;

export interface LoginApiError {
	fieldErrors: LoginFieldErrors;
	message?: string;
}

export type UnknownRecord = Record<string, unknown>;

export interface LoginPayload {
	email: string;
	password: string;
}

export type LoginValues = InferInput<typeof loginSchema>;

export const PASSWORD_MIN_LENGTH = 10;

/** Orden de recorrido del formulario; el foco va al primer campo con error. */

export type LoginErrors = Partial<Record<LoginField, string>>;
