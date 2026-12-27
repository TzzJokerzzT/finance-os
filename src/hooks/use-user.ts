"use client";

import { useQuery } from "@tanstack/react-query";

import {
	getCurrentSession,
	type SessionData,
} from "@/src/services/auth/session-service";

/** Clave de caché de la sesión; `useLogout` la usa para limpiarla. */
export const SESSION_QUERY_KEY = ["auth", "session"] as const;

/**
 * Ventana en la que la sesión se considera fresca (KAN-298).
 *
 * La guarda, el header, la barra lateral y el diálogo de inactividad comparten
 * la misma consulta: con `staleTime` en cero el primer montaje del layout tras
 * resolver la sesión disparaba un segundo `GET /api/v1/auth/me`. Un minuto
 * evita esa llamada doble y mantiene la sesión renovable con `refetch`.
 */
export const SESSION_STALE_TIME_MS = 60_000;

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
		staleTime: SESSION_STALE_TIME_MS,
	});
}
