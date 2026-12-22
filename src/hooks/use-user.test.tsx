// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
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

import type { SessionData } from "@/src/services/auth/session-service";
import { AUTH_ME_ENDPOINT } from "@/src/services/auth/session-service";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { createTestQueryClient } from "@/src/test/render";

import { useCurrentUser } from "./use-user";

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

function renderCurrentUserHook() {
	const queryClient = createTestQueryClient();

	return renderHook(() => useCurrentUser(), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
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

describe("useCurrentUser", () => {
	test("consulta la sesión y expone usuario y workspace", async () => {
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
				HttpResponse.json({
					status: "success",
					data: SESSION,
					message: "Sesión activa",
				}),
			),
		);

		const { result } = renderCurrentUserHook();

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		expect(result.current.data).toEqual(SESSION);
	});

	test("expone el error cuando no hay sesión activa", async () => {
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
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

		const { result } = renderCurrentUserHook();

		await waitFor(() => {
			expect(result.current.isError).toBe(true);
		});
	});
});
