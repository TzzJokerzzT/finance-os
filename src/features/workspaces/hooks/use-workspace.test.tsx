// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { waitFor } from "@testing-library/react";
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

import { renderHookWithQueryClient } from "@/src/features/analytics/hooks/test-harness";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { WORKSPACES_ENDPOINT } from "../services/workspace-service";
import { useWorkspace, useWorkspaceTimezone } from "./use-workspace";

const WORKSPACE = {
	id: "ws_1",
	name: "Espacio personal",
	baseCurrency: "COP",
	timezone: "Europe/Madrid",
	role: "OWNER",
	createdAt: "2026-01-01T00:00:00.000Z",
};

beforeAll(() => listen());
beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});
afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});
afterAll(() => close());

describe("useWorkspaceTimezone (KAN-294)", () => {
	test("devuelve America/Bogota mientras no hay respuesta del espacio", () => {
		const { result } = renderHookWithQueryClient(() => useWorkspaceTimezone());

		expect(result.current).toBe("America/Bogota");
	});

	test("usa la zona horaria que informa el espacio", async () => {
		server.use(
			http.get(apiUrl(`${WORKSPACES_ENDPOINT}/current`), () =>
				HttpResponse.json({
					status: "success",
					data: WORKSPACE,
					message: "Ok",
				}),
			),
		);
		const { result } = renderHookWithQueryClient(() => useWorkspaceTimezone());

		await waitFor(() => expect(result.current).toBe("Europe/Madrid"));
	});

	test("useWorkspace expone el detalle del espacio", async () => {
		server.use(
			http.get(apiUrl(`${WORKSPACES_ENDPOINT}/current`), () =>
				HttpResponse.json({
					status: "success",
					data: WORKSPACE,
					message: "Ok",
				}),
			),
		);
		const { result } = renderHookWithQueryClient(() => useWorkspace());

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data).toEqual(WORKSPACE);
	});
});
