import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";

import { createTestQueryClient } from "@/src/test/render";

/** Monta un hook con un QueryClient limpio y lo devuelve junto al cliente. */
export function renderHookWithQueryClient<T>(callback: () => T) {
	const queryClient = createTestQueryClient();

	const hook = renderHook(callback, {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});

	return { ...hook, queryClient };
}
