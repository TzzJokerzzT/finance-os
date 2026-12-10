import { httpClient } from "@/src/services/http/client";

import type { RegisterPayload } from "../utils/register-payload";

/**
 * Servicio de registro: solo arma la petición y devuelve el cuerpo de éxito.
 *
 * El error de axios se deja pasar tal cual; traducirlo a campos y aviso es
 * responsabilidad del hook (`useRegister`), que conoce al formulario.
 */

export const REGISTER_ENDPOINT = "/api/v1/auth/register";

/**
 * Cuerpo de éxito del registro. La API puede devolver la cuenta creada y, si ya
 * emite sesión, el token; el formulario solo necesita saber que hubo éxito, así
 * que no se inventan campos obligatorios.
 */
export type RegisterResponse = Record<string, unknown>;

/** `POST /api/v1/auth/register` (S2). */
export async function registerAccount(
	payload: RegisterPayload,
): Promise<RegisterResponse> {
	const { data } = await httpClient.post<RegisterResponse>(
		REGISTER_ENDPOINT,
		payload,
	);

	return data;
}
