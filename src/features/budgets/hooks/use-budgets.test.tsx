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
import { BUDGET_LIST_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import {
	BUDGETS_QUERY_KEY,
	budgetDetailQueryKey,
	budgetProgressDetailQueryKey,
	budgetsListQueryKey,
	budgetsProgressQueryKey,
	useBudgets,
} from "./use-budgets";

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

describe("query keys de presupuestos", () => {
	test("deriva listado, progreso y detalle del prefijo propio", () => {
		expect(BUDGETS_QUERY_KEY).toEqual(["budgets"]);
		expect(budgetsListQueryKey({ status: "ACTIVE" })).toEqual([
			"budgets",
			"list",
			{ status: "ACTIVE" },
		]);
		expect(budgetsProgressQueryKey({ categoryId: "cat_1" })).toEqual([
			"budgets",
			"progress",
			"list",
			{ categoryId: "cat_1" },
		]);
		expect(budgetDetailQueryKey("bud_1")).toEqual([
			"budgets",
			"detail",
			"bud_1",
		]);
		expect(budgetProgressDetailQueryKey("bud_1")).toEqual([
			"budgets",
			"progress",
			"detail",
			"bud_1",
		]);
	});
});

describe("useBudgets", () => {
	test("carga el listado con sus parámetros y expone items", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(BUDGETS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: BUDGET_LIST_FIXTURE,
					message: "Presupuestos obtenidos correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useBudgets({ status: "ACTIVE", categoryId: "cat_1" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(BUDGET_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
		expect(requestedUrl?.searchParams.get("categoryId")).toBe("cat_1");
	});

	test("normaliza el error 401 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(BUDGETS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useBudgets());

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
	});
});
