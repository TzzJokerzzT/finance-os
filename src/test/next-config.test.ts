import { afterEach, describe, expect, test, vi } from "vitest";

import nextConfig from "../../next.config";

function resolveRewrites(): Promise<unknown> {
	const rewrites = nextConfig.rewrites;

	if (typeof rewrites !== "function") {
		return Promise.reject(
			new Error("next.config debe declarar rewrites como función"),
		);
	}

	return Promise.resolve(rewrites());
}

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("rewrites del proxy de API", () => {
	test("sin API_ORIGIN no declara rewrites", async () => {
		vi.stubEnv("API_ORIGIN", "");

		await expect(resolveRewrites()).resolves.toEqual([]);
	});

	test("reenvía /api/v1/* a API_ORIGIN sin doble barra", async () => {
		vi.stubEnv("API_ORIGIN", "https://api.ejemplo.invalid/");

		await expect(resolveRewrites()).resolves.toEqual([
			{
				source: "/api/v1/:path*",
				destination: "https://api.ejemplo.invalid/api/v1/:path*",
			},
		]);
	});
});
