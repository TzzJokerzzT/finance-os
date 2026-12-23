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
import { renderHookWithQueryClient } from "./test-harness";
import { BUDGETS_QUERY_KEY, budgetDetailQueryKey } from "./use-budgets";
import { useUpdateBudget } from "./use-update-budget";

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

describe("useUpdateBudget", () => {
	test("envía el PATCH, actualiza el detalle e invalida presupuestos", async () => {
		const updated = { ...BUDGET_FIXTURE, limitAmount: 2000000 };
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateBudget(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${BUDGETS_ENDPOINT}/bud_1`), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json({
					status: "success",
					data: updated,
					message: "Presupuesto actualizado correctamente",
				});
			}),
		);

		act(() => {
			result.current.mutate({
				id: "bud_1",
				payload: { limitAmount: 2000000 },
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({ limitAmount: 2000000 });
		expect(result.current.data).toEqual(updated);
		expect(queryClient.getQueryData(budgetDetailQueryKey("bud_1"))).toEqual(
			updated,
		);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: BUDGETS_QUERY_KEY,
		});
	});

	test("normaliza BUDGET_ALREADY_CONSUMED al campo del monto y no invalida", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateBudget(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${BUDGETS_ENDPOINT}/bud_1`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "BUDGET_ALREADY_CONSUMED", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				id: "bud_1",
				payload: { limitAmount: 10 },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {
				limitAmount:
					"No puedes cambiar el monto de un presupuesto que ya registra consumo.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
