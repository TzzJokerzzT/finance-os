"use client";

import { useQuery } from "@tanstack/react-query";

import {
	getCurrentSession,
	type SessionData,
} from "@/src/services/auth/session-service";

/** Clave de caché de la sesión; `useLogout` la usa para limpiarla. */
export const SESSION_QUERY_KEY = ["auth", "session"] as const;

/**
 * Sesión activa (`GET /api/v1/auth/me`) sobre TanStack Query.
 *
 * Sin reintentos: un 401 significa que no hay sesión, no una falla pasajera.
 * El error de axios queda expuesto para que cada consumidor decida si redirige
 * al login o muestra un aviso.
 */
export function useCurrentUser() {
	return useQuery<SessionData>({
		queryKey: SESSION_QUERY_KEY,
		queryFn: getCurrentSession,
		retry: false,
	});
}
