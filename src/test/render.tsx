import { type ReactElement, type ReactNode, useMemo } from "react";
import { Toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	type RenderOptions,
	type RenderResult,
	render,
} from "@testing-library/react";

import { CustomToast, toastQueue } from "@/src/components/ui/toast";

/**
 * jsdom no implementa `ResizeObserver` y la región de toasts de HeroUI mide su
 * contenido al montar. El sustituto no emite medidas: ninguna aserción de esta
 * suite depende de geometría.
 */
class ResizeObserverStub implements ResizeObserver {
	observe(): void {
		// Sin medidas: no hay nada que recalcular.
	}

	unobserve(): void {
		// Sin medidas: no hay nada que recalcular.
	}

	disconnect(): void {
		// Sin medidas: no hay nada que recalcular.
	}
}

if (typeof globalThis.ResizeObserver === "undefined") {
	globalThis.ResizeObserver = ResizeObserverStub;
}

/**
 * Cliente de consultas para un test: sin reintentos en las mutaciones (un alta
 * reenviada duplicaría la cuenta) y sin reintentos de consulta, para que un
 * fallo de red llegue al formulario en vez de repetirse en silencio.
 */
export function createTestQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: { retry: 0, refetchOnWindowFocus: false },
			mutations: { retry: 0 },
		},
	});
}

export interface TestProvidersProps {
	children: ReactNode;
	/** Cliente propio, para inspeccionar la caché desde el test. */
	queryClient?: QueryClient;
}

/** Proveedores que el árbol de la aplicación monta en `app/providers.tsx`. */
export function TestProviders({ children, queryClient }: TestProvidersProps) {
	const client = useMemo(
		() => queryClient ?? createTestQueryClient(),
		[queryClient],
	);

	return (
		<QueryClientProvider client={client}>
			<Toast.Provider placement="bottom end" queue={toastQueue}>
				{({ toast }) => <CustomToast toast={toast} />}
			</Toast.Provider>
			{children}
		</QueryClientProvider>
	);
}

export interface RenderWithProvidersOptions
	extends Omit<RenderOptions, "wrapper"> {
	/** Cliente propio, para inspeccionar la caché desde el test. */
	queryClient?: QueryClient;
}

export interface RenderWithProvidersResult extends RenderResult {
	/** El cliente que quedó montado, con o sin uno inyectado. */
	queryClient: QueryClient;
}

/**
 * Renderiza el sujeto dentro de los proveedores que la aplicación monta
 * (`QueryClientProvider` y la región de toasts) para que el test ejercite el
 * mismo árbol que producción.
 */
export function renderWithProviders(
	ui: ReactElement,
	{ queryClient, ...options }: RenderWithProvidersOptions = {},
): RenderWithProvidersResult {
	const client = queryClient ?? createTestQueryClient();

	const result = render(ui, {
		wrapper: ({ children }) => (
			<TestProviders queryClient={client}>{children}</TestProviders>
		),
		...options,
	});

	return { ...result, queryClient: client };
}
