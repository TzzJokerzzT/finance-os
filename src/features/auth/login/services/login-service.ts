import { httpClient } from "@/src/services/http/client";

import type { LoginPayload } from "../utils/types";

export const REGISTER_ENDPOINT = "/api/v1/auth/login";

/**
 * Cuerpo de éxito del registro. La API puede devolver la cuenta creada y, si ya
 * emite sesión, el token; el formulario solo necesita saber que hubo éxito, así
 * que no se inventan campos obligatorios.
 */
export type LoginResponse = Record<string, unknown>;

export async function loginAccount(
	payload: LoginPayload,
): Promise<LoginResponse> {
	const { data } = await httpClient.post<LoginResponse>(
		REGISTER_ENDPOINT,
		payload,
	);

	return data;
}
