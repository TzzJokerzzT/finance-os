// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { isAxiosError } from "axios";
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
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import {
	AUTH_LOGOUT_ENDPOINT,
	AUTH_ME_ENDPOINT,
	getCurrentSession,
	logoutSession,
	type SessionData,
} from "./session-service";

const SESSION: SessionData = {
	user: {
		id: "0195c3a8-7b1e-7a2c-9d4e-123456789abc",
		email: "ana.perez@example.com",
		displayName: "Ana Pérez",
		createdAt: "2026-12-15T18:30:00.000Z",
	},
	workspace: {
		id: "0195c3a8-7b1e-7a2c-9d4e-abcdef123456",
		name: "Espacio de Ana Pérez",
		role: "OWNER",
	},
	expiresAt: "2026-12-15T19:00:00.000Z",
	idleTimeoutSeconds: 1800,
};

const UNAUTHENTICATED_BODY = {
	status: "error",
	data: null,
	message: "Se requiere una sesión activa.",
	errors: { code: "UNAUTHENTICATED", fields: null },
};

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});

afterAll(() => {
	close();
});

describe("getCurrentSession", () => {
	test(`hace GET ${AUTH_ME_ENDPOINT} y devuelve usuario, workspace, expiresAt e idleTimeoutSeconds`, async () => {
		const requests: { method: string; path: string }[] = [];

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), ({ request }) => {
				requests.push({
					method: request.method,
					path: new URL(request.url).pathname,
				});
				return HttpResponse.json({
					status: "success",
					data: SESSION,
					message: "Sesión activa",
				});
			}),
		);

		await expect(getCurrentSession()).resolves.toEqual(SESSION);
		expect(requests).toEqual([{ method: "GET", path: AUTH_ME_ENDPOINT }]);
	});

	test("propaga expiresAt e idleTimeoutSeconds del contrato de sesión", async () => {
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
				HttpResponse.json({
					status: "success",
					data: SESSION,
					message: "Sesión activa",
				}),
			),
		);

		const session = await getCurrentSession();

		expect(session.user).toEqual(SESSION.user);
		expect(session.workspace).toEqual(SESSION.workspace);
		expect(session.expiresAt).toBe(SESSION.expiresAt);
		expect(session.idleTimeoutSeconds).toBe(SESSION.idleTimeoutSeconds);
	});

	test("deja pasar el 401 con el cuerpo de error del backend", async () => {
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
				HttpResponse.json(UNAUTHENTICATED_BODY, { status: 401 }),
			),
		);

		const error = await getCurrentSession().catch((caught: unknown) => caught);

		expect(isAxiosError(error)).toBe(true);
		if (isAxiosError(error)) {
			expect(error.response?.status).toBe(401);
			expect(error.response?.data).toEqual(UNAUTHENTICATED_BODY);
		}
	});
});

describe("logoutSession", () => {
	test(`hace POST ${AUTH_LOGOUT_ENDPOINT} y resuelve sin cuerpo`, async () => {
		const requests: { method: string; path: string }[] = [];

		server.use(
			http.post(apiUrl(AUTH_LOGOUT_ENDPOINT), ({ request }) => {
				requests.push({
					method: request.method,
					path: new URL(request.url).pathname,
				});
				return new HttpResponse(null, { status: 204 });
			}),
		);

		await expect(logoutSession()).resolves.toBeUndefined();
		expect(requests).toEqual([{ method: "POST", path: AUTH_LOGOUT_ENDPOINT }]);
	});

	test("deja pasar el 401 cuando no hay sesión activa", async () => {
		server.use(
			http.post(apiUrl(AUTH_LOGOUT_ENDPOINT), () =>
				HttpResponse.json(UNAUTHENTICATED_BODY, { status: 401 }),
			),
		);

		const error = await logoutSession().catch((caught: unknown) => caught);

		expect(isAxiosError(error)).toBe(true);
		if (isAxiosError(error)) {
			expect(error.response?.status).toBe(401);
		}
	});
});
