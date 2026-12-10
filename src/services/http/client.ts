import axios from "axios";

/**
 * Cliente HTTP compartido de la aplicación.
 *
 * Una sola instancia para todos los slices: la URL base sale de
 * `NEXT_PUBLIC_API_URL` y todo viaja como JSON. Sin la variable axios pediría
 * una ruta relativa contra el dominio de la página y el fallo aparecería como
 * un 404 confuso; aquí la petición se corta con un mensaje accionable.
 */
const DEFAULT_TIMEOUT_MS = 15_000;

/** Lee la variable y falla nombrando `NEXT_PUBLIC_API_URL` si no existe. */
export function requireApiBaseUrl(): string {
	const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

	if (!baseUrl) {
		throw new Error(
			"Falta la variable NEXT_PUBLIC_API_URL: define la URL base de la API en .env.local (por ejemplo NEXT_PUBLIC_API_URL=https://api.financeos.co) y reinicia el servidor.",
		);
	}

	return baseUrl;
}

export const httpClient = axios.create({
	// En cada petición el interceptor vuelve a resolver y validar la variable,
	// así un build sin `.env` compila y el error aparece en la primera llamada.
	baseURL: process.env.NEXT_PUBLIC_API_URL?.trim() || undefined,
	timeout: DEFAULT_TIMEOUT_MS,
	headers: { "Content-Type": "application/json" },
});

httpClient.interceptors.request.use((config) => {
	config.baseURL = requireApiBaseUrl();
	return config;
});
