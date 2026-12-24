// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { act, waitFor } from "@testing-library/react";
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
import type { CreateBudgetPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { BUDGETS_QUERY_KEY } from "./use-budgets";
import { useCreateBudget } from "./use-create-budget";

const PAYLOAD: CreateBudgetPayload = {
	categoryId: "cat_1",
	name: "Alimentación",
	periodType: "MONTHLY",
	startDate: "2026-11-01T00:00:00.000Z",
	endDate: "2026-11-30T00:00:00.000Z",
	limitAmount: 1500000,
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

describe("useCreateBudget", () => {
	test("envía el alta e invalida presupuestos", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateBudget(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(BUDGETS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: BUDGET_FIXTURE,
						message: "Presupuesto creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual(PAYLOAD);
		expect(result.current.data).toEqual(BUDGET_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: BUDGETS_QUERY_KEY,
		});
	});

	test("normaliza BUDGET_OVERLAP al campo categoría y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateBudget(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(BUDGETS_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "BUDGET_OVERLAP", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {
				categoryId:
					"Ya existe un presupuesto para esta categoría en un periodo superpuesto.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
