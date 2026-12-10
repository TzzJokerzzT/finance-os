"use client";

import { type ReactNode, useState } from "react";
import { Toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { CustomToast, toastQueue } from "@/src/components/ui/toast";

/**
 * Opciones por defecto de la caché de consultas.
 *
 * - `retry: 1` como máximo: un reintento, nunca una tormenta de peticiones.
 * - Las mutaciones no se reintentan solas: reenviar un alta ya fallada puede
 *   duplicar cuentas.
 * - Sin refetch al recuperar el foco: el formulario de registro no necesita
 *   datos frescos en segundo plano.
 */
function createQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: {
				retry: 1,
				refetchOnWindowFocus: false,
			},
			mutations: {
				retry: 0,
			},
		},
	});
}

/** Proveedor de TanStack Query: un solo `QueryClient` por árbol de React. */
export function Providers({ children }: { children: ReactNode }) {
	// Crearlo en cada render perdería la caché entre renders; `useState` con la
	// función inicializadora lo mantiene estable durante toda la sesión.
	const [queryClient] = useState(createQueryClient);

	return (
		<QueryClientProvider client={queryClient}>
			<Toast.Provider placement="bottom end" queue={toastQueue}>
				{({ toast }) => <CustomToast toast={toast} />}
			</Toast.Provider>
			{children}
		</QueryClientProvider>
	);
}
