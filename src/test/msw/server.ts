import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";

/**
 * Origen ficticio de la API para toda la suite de integración.
 *
 * El XHR de jsdom aplica CORS y descarta la petición antes de que MSW pueda
 * verla, así que el origen tiene que coincidir con el documento del test. Cada
 * archivo que habla con la API lo fija con
 * `// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}`
 * y apunta `NEXT_PUBLIC_API_URL` aquí. `.invalid` está reservado por la RFC 2606
 * y nunca resuelve: una petición que MSW no intercepte falla en vez de salir a
 * la red.
 */
export const API_BASE_URL = "https://api.financeos.invalid";

/** URL absoluta de un endpoint de la API ficticia, para los handlers de MSW. */
export function apiUrl(path: string): string {
	return `${API_BASE_URL}${path}`;
}

/**
 * Espacio de trabajo por defecto para los tests: el hook de zona horaria lo
 * consulta en cuanto se monta un formulario o vista. Cada test puede
 * sobrescribirlo con `server.use` (por ejemplo, para otra zona horaria).
 */
const DEFAULT_WORKSPACE_HANDLER = http.get(
	apiUrl("/api/v1/workspaces/current"),
	() =>
		HttpResponse.json({
			status: "success",
			data: {
				id: "ws_1",
				name: "Espacio personal",
				baseCurrency: "COP",
				timezone: "America/Bogota",
				role: "OWNER",
				createdAt: "2026-01-01T00:00:00.000Z",
			},
			message: "Espacio obtenido correctamente",
		}),
);

/** Servidor MSW compartido: un solo ciclo de vida por archivo de test. */
export const server = setupServer(DEFAULT_WORKSPACE_HANDLER);

/** Empieza a interceptar; una petición sin handler falla el test. */
// MSW 3 renombró `onUnhandledRequest` a `onUnhandledFrame`: con este nombre la
// petición sin handler se rechaza en vez de escaparse a la red, que es lo que
// sostiene el aislamiento de la suite.
export function listen(): void {
	server.listen({ onUnhandledFrame: "error" });
}

/** Devuelve los handlers a los del archivo y descarta los de cada test. */
export function resetHandlers(): void {
	server.resetHandlers();
}

/** Deja de interceptar y restaura los globals que tocó MSW. */
export function close(): void {
	server.close();
}
