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

import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { BUDGETS_ENDPOINT } from "../services/budget-service";
import { BUDGET_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useBudget } from "./use-budget";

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

describe("useBudget", () => {
	test("carga el detalle del presupuesto", async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/bud_1`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return HttpResponse.json({
					status: "success",
					data: BUDGET_FIXTURE,
					message: "Presupuesto obtenido correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() => useBudget("bud_1"));

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(BUDGET_FIXTURE);
		expect(requestedPath).toBe(`${BUDGETS_ENDPOINT}/bud_1`);
	});

	test("normaliza BUDGET_NOT_FOUND a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/missing`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "BUDGET_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useBudget("missing"));

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No encontramos el presupuesto solicitado.",
		});
	});

	test("sin id no dispara la petición", () => {
		const { result } = renderHookWithQueryClient(() => useBudget(null));

		expect(result.current.fetchStatus).toBe("idle");
		expect(result.current.isPending).toBe(true);
	});
});
