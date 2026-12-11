// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { HttpResponse, http } from "msw";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";

import {
	API_BASE_URL,
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { httpClient, requireApiBaseUrl } from "./client";

const MISSING_VARIABLE = /Falta la variable NEXT_PUBLIC_API_URL/;

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE_URL);
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});

afterAll(() => {
	close();
});

describe("requireApiBaseUrl", () => {
	test("devuelve la URL sin los espacios de alrededor", () => {
		vi.stubEnv("NEXT_PUBLIC_API_URL", `  ${API_BASE_URL}  `);

		expect(requireApiBaseUrl()).toBe(API_BASE_URL);
	});

	test("sin la variable falla nombrando NEXT_PUBLIC_API_URL", () => {
		vi.stubEnv("NEXT_PUBLIC_API_URL", "");

		expect(() => requireApiBaseUrl()).toThrow(MISSING_VARIABLE);
	});

	test("una variable con solo espacios no sirve como base", () => {
		vi.stubEnv("NEXT_PUBLIC_API_URL", "   ");

		expect(() => requireApiBaseUrl()).toThrow(MISSING_VARIABLE);
	});
});

describe("httpClient", () => {
	test("envía el cuerpo como JSON", async () => {
		let contentType: string | null = null;

		server.use(
			http.post(apiUrl("/api/v1/ping"), ({ request }) => {
				contentType = request.headers.get("Content-Type");
				return HttpResponse.json({ ok: true });
			}),
		);

		const response = await httpClient.post("/api/v1/ping", { ping: true });

		expect(response.status).toBe(200);
		expect(response.data).toEqual({ ok: true });
		expect(contentType).toContain("application/json");
	});

	test("vuelve a validar la variable en cada petición", async () => {
		server.use(
			http.get(apiUrl("/api/v1/ping"), () => HttpResponse.json({ ok: true })),
		);

		const first = await httpClient.get("/api/v1/ping");
		expect(first.status).toBe(200);

		// La misma instancia, ya usada, tiene que volver a leer la variable:
		// el build no se rompe por no tener `.env`, la primera llamada sí.
		vi.stubEnv("NEXT_PUBLIC_API_URL", "");

		await expect(httpClient.get("/api/v1/ping")).rejects.toThrow(
			MISSING_VARIABLE,
		);
	});

	test("recorta los espacios de la variable antes de pedir", async () => {
		vi.stubEnv("NEXT_PUBLIC_API_URL", `  ${API_BASE_URL}  `);
		server.use(
			http.get(apiUrl("/api/v1/ping"), () => HttpResponse.json({ ok: true })),
		);

		// Sin el recorte la URL no coincidiría con el handler y MSW fallaría.
		const response = await httpClient.get("/api/v1/ping");

		expect(response.data).toEqual({ ok: true });
	});
});
