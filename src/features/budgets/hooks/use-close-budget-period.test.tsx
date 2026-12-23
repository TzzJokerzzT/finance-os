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
import { CLOSED_BUDGET_PERIOD_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { BUDGETS_QUERY_KEY } from "./use-budgets";
import { useCloseBudgetPeriod } from "./use-close-budget-period";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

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

describe("useCloseBudgetPeriod", () => {
	test("cierra el periodo e invalida presupuestos y notificaciones", async () => {
		let requestedPath: string | undefined;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCloseBudgetPeriod(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl(`${BUDGETS_ENDPOINT}/bud_1/close-period`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return HttpResponse.json({
						status: "success",
						data: CLOSED_BUDGET_PERIOD_FIXTURE,
						message: "Periodo cerrado correctamente",
					});
				},
			),
		);

		act(() => {
			result.current.mutate("bud_1");
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(requestedPath).toBe(`${BUDGETS_ENDPOINT}/bud_1/close-period`);
		expect(result.current.data).toEqual(CLOSED_BUDGET_PERIOD_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: BUDGETS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: NOTIFICATIONS_QUERY_KEY,
		});
	});

	test("normaliza BUDGET_PERIOD_NOT_ENDED y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCloseBudgetPeriod(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${BUDGETS_ENDPOINT}/bud_1/close-period`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "BUDGET_PERIOD_NOT_ENDED", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate("bud_1");
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message:
				"Solo se puede cerrar un presupuesto cuando ha finalizado su periodo.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
