import { httpClient } from "@/src/services/http/client";

import type { LoginPayload } from "../utils/types";

export const LOGIN_ENDPOINT = "/api/v1/auth/login";

/**
 * Cuerpo de éxito del login. La API devuelve la sesión iniciada; el formulario
 * solo necesita saber que hubo éxito, así que no se inventan campos
 * obligatorios.
 */
export type LoginResponse = Record<string, unknown>;

/** `POST /api/v1/auth/login`: inicia sesión y guarda la cookie HttpOnly. */
export async function loginAccount(
	payload: LoginPayload,
): Promise<LoginResponse> {
	const { data } = await httpClient.post<LoginResponse>(
		LOGIN_ENDPOINT,
		payload,
		// La sesión vive en la cookie HttpOnly `fos_session`: sin esto el
		// navegador no guarda la cookie que devuelve el backend en el login.
		{ withCredentials: true },
	);

	return data;
}
