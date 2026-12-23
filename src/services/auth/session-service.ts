import { httpClient } from "@/src/services/http/client";

/**
 * Servicios de sesión compartidos entre features (`GET /api/v1/auth/me` y
 * `POST /api/v1/auth/logout`).
 *
 * La sesión viaja en la cookie HttpOnly `fos_session`; por eso las peticiones
 * se hacen con `withCredentials` para que el navegador la envíe y acepte la
 * cookie que el backend emite o borra.
 *
 * Los errores de axios (401 sin sesión, 429 límite de peticiones) se dejan
 * pasar tal cual, igual que en los servicios de cada slice: traducirlos es
 * responsabilidad de quien consume el hook.
 */

export const AUTH_ME_ENDPOINT = "/api/v1/auth/me";
export const AUTH_LOGOUT_ENDPOINT = "/api/v1/auth/logout";

export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER";

export interface SessionUser {
	id: string;
	email: string;
	displayName: string;
	createdAt: string;
}

export interface SessionWorkspace {
	id: string;
	name: string;
	role: WorkspaceRole;
}

/** Datos de la sesión activa: el usuario, su espacio y su expiración. */
export interface SessionData {
	user: SessionUser;
	workspace: SessionWorkspace | null;
	/** Instante ISO 8601 UTC en que expira la sesión por inactividad. */
	expiresAt?: string;
	/** Ventana de inactividad configurada por el servidor, en segundos. */
	idleTimeoutSeconds?: number;
}

interface SessionEnvelope {
	status: "success";
	data: SessionData;
	message: string;
}

/** `GET /api/v1/auth/me`: usuario y workspace de la sesión activa. */
export async function getCurrentSession(): Promise<SessionData> {
	const { data } = await httpClient.get<SessionEnvelope>(AUTH_ME_ENDPOINT, {
		withCredentials: true,
	});

	return data.data;
}

/** `POST /api/v1/auth/logout`: revoca la sesión y borra la cookie. */
export async function logoutSession(): Promise<void> {
	await httpClient.post(AUTH_LOGOUT_ENDPOINT, undefined, {
		withCredentials: true,
	});
}
