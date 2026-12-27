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
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { getCurrentWorkspace, WORKSPACES_ENDPOINT } from "./workspace-service";

const WORKSPACE = {
	id: "ws_1",
	name: "Espacio personal",
	baseCurrency: "COP",
	timezone: "America/Bogota",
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

describe("workspace-service", () => {
	test("obtiene el espacio actual con su zona horaria", async () => {
		let path = "";
		server.use(
			http.get(apiUrl(`${WORKSPACES_ENDPOINT}/current`), ({ request }) => {
				path = new URL(request.url).pathname;
				return HttpResponse.json({
					status: "success",
					data: WORKSPACE,
					message: "Espacio obtenido correctamente",
				});
			}),
		);

		await expect(getCurrentWorkspace()).resolves.toEqual(WORKSPACE);
		expect(path).toBe("/api/v1/workspaces/current");
	});
});
