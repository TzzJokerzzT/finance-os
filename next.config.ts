import type { NextConfig } from "next";

/**
 * Origen del backend para el proxy same-origin de `/api/v1/*`.
 *
 * La sesión viaja en una cookie HttpOnly con `SameSite=Lax`; si el navegador
 * llama directo a otro dominio, la cookie no se guarda ni se envía. Con el
 * rewrite la app pide a su propio origen y Next reenvía al backend, así que la
 * cookie pasa a ser first-party. Sin `API_ORIGIN` no se declara el rewrite:
 * el build compila igual y las peticiones fallan en vez de apuntarse a sí
 * mismas en un bucle.
 */
function resolveApiOrigin(): string | undefined {
	const origin = process.env.API_ORIGIN?.trim();

	return origin ? origin.replace(/\/+$/, "") : undefined;
}

const nextConfig: NextConfig = {
	/* config options here */
	cacheComponents: true,
	partialPrefetching: true,
	reactCompiler: true,
	turbopack: {
		rules: {
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
	rewrites() {
		const apiOrigin = resolveApiOrigin();

		if (!apiOrigin) {
			return Promise.resolve([]);
		}

		return Promise.resolve([
			{
				source: "/api/v1/:path*",
				destination: `${apiOrigin}/api/v1/:path*`,
			},
		]);
	},
};

export default nextConfig;
