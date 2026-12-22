// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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
	AUTH_LOGOUT_ENDPOINT,
	type SessionData,
} from "@/src/services/auth/session-service";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { createTestQueryClient } from "@/src/test/render";

import { IDLE_STORAGE_KEY } from "./use-idle-session";
import { useLogout } from "./use-logout";
import { SESSION_QUERY_KEY } from "./use-user";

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
};

function renderLogoutHook() {
	const queryClient = createTestQueryClient();

	return {
		queryClient,
		...renderHook(() => useLogout(), {
			wrapper: ({ children }: { children: ReactNode }) => (
				<QueryClientProvider client={queryClient}>
					{children}
				</QueryClientProvider>
			),
		}),
	};
}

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

describe("useLogout", () => {
	test("cierra la sesión en el backend y limpia la caché de sesión", async () => {
		const requests: string[] = [];

		server.use(
			http.post(apiUrl(AUTH_LOGOUT_ENDPOINT), ({ request }) => {
				requests.push(new URL(request.url).pathname);
				return new HttpResponse(null, { status: 204 });
			}),
		);

		const { result, queryClient } = renderLogoutHook();
		queryClient.setQueryData(SESSION_QUERY_KEY, SESSION);

		act(() => {
			result.current.mutate();
		});

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		expect(requests).toEqual([AUTH_LOGOUT_ENDPOINT]);
		expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeUndefined();
	});

	test("expone el error cuando el backend rechaza el cierre", async () => {
		server.use(
			http.post(apiUrl(AUTH_LOGOUT_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Se requiere una sesión activa.",
						errors: { code: "UNAUTHENTICATED", fields: null },
					},
					{ status: 401 },
				),
			),
		);

		const { result } = renderLogoutHook();

		act(() => {
			result.current.mutate();
		});

		await waitFor(() => {
			expect(result.current.isError).toBe(true);
		});
	});

	test("limpia el deadline de inactividad al cerrar sesión", async () => {
		server.use(
			http.post(
				apiUrl(AUTH_LOGOUT_ENDPOINT),
				() => new HttpResponse(null, { status: 204 }),
			),
		);

		const { result } = renderLogoutHook();
		window.localStorage.setItem(IDLE_STORAGE_KEY, String(Date.now() + 60_000));

		act(() => {
			result.current.mutate();
		});

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		expect(window.localStorage.getItem(IDLE_STORAGE_KEY)).toBeNull();
	});
});
