// El documento vive en el origen de la API porque el XHR de jsdom bloquea
// peticiones cross-origin antes de que MSW las vea. Para probar que `baseURL`
// se aplica de verdad, la base lleva un prefijo de ruta: el handler solo existe
// en `https://api.financeos.invalid/gateway/...`, así que sin `baseURL` la
// petición cae en `/api/v1/ping`, ningún handler la cubre y el test falla.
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
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { httpClient } from "./client";

const GATEWAY = `${API_BASE_URL}/gateway`;

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", GATEWAY);
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});

afterAll(() => {
	close();
});

describe("httpClient · base", () => {
	test("antepone la base configurada a la ruta de la petición", async () => {
		const requested: string[] = [];

		server.use(
			http.post(`${GATEWAY}/api/v1/ping`, ({ request }) => {
				requested.push(new URL(request.url).pathname);
				return HttpResponse.json({ ok: true });
			}),
		);

		await expect(
			httpClient.post("/api/v1/ping", { ping: true }),
		).resolves.toMatchObject({ data: { ok: true } });

		expect(requested).toEqual(["/gateway/api/v1/ping"]);
	});
});
