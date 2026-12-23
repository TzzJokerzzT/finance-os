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
import { useCloseExpiredBudgetPeriods } from "./use-close-expired-budget-periods";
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

describe("useCloseExpiredBudgetPeriods", () => {
	test("cierra los periodos vencidos e invalida presupuestos y notificaciones", async () => {
		const data = { closed: [CLOSED_BUDGET_PERIOD_FIXTURE] };
		let requestedPath: string | undefined;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCloseExpiredBudgetPeriods(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl(`${BUDGETS_ENDPOINT}/close-expired-periods`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return HttpResponse.json({
						status: "success",
						data,
						message: "Periodos vencidos cerrados correctamente",
					});
				},
			),
		);

		act(() => {
			result.current.mutate();
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(requestedPath).toBe(`${BUDGETS_ENDPOINT}/close-expired-periods`);
		expect(result.current.data).toEqual(data);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: BUDGETS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: NOTIFICATIONS_QUERY_KEY,
		});
	});

	test("normaliza el error 403 y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCloseExpiredBudgetPeriods(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${BUDGETS_ENDPOINT}/close-expired-periods`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		act(() => {
			result.current.mutate();
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No tienes permiso para hacer esto en este espacio.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
