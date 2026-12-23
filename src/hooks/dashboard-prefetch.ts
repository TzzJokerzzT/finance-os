import type { QueryKey } from "@tanstack/react-query";

/** Consulta que el panel necesita tener resuelta antes de mostrarse. */
export interface DashboardPrefetchQuery {
	queryKey: QueryKey;
	queryFn: () => Promise<unknown>;
}

/**
 * Consultas iniciales del dashboard.
 *
 * `RouteGuard` espera a que todas se resuelvan antes de revelar el contenido
 * del panel, así que al entrar los datos ya están en la caché de TanStack
 * Query. Cada feature del dashboard registra aquí su consulta de arranque;
 * hoy ninguna feature con datos está conectada y la lista está vacía.
 */
export const DASHBOARD_PREFETCH_QUERIES: readonly DashboardPrefetchQuery[] = [];
