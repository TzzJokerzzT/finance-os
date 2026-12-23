"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { logoutSession } from "@/src/services/auth/session-service";

import { clearIdleDeadline } from "./use-idle-session";
import { SESSION_QUERY_KEY } from "./use-user";

/**
 * Cierre de sesión (`POST /api/v1/auth/logout`) sobre TanStack Query.
 *
 * Al resolver con éxito limpia la caché de sesión para que el próximo
 * `useCurrentUser` vuelva a consultar al backend. Un error del backend (por
 * ejemplo 401 si la sesión ya expiró) se expone en la mutación.
 */
export function useLogout() {
	const queryClient = useQueryClient();

	return useMutation<void>({
		networkMode: "always",
		mutationFn: logoutSession,
		onSuccess: () => {
			queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
			clearIdleDeadline();
		},
	});
}
