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
import { BUDGET_PROGRESS_LIST_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useBudgetsProgress } from "./use-budgets-progress";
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

describe("useBudgetsProgress", () => {
	test("carga el progreso con filtros e invalida notificaciones por las alertas", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/progress`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: BUDGET_PROGRESS_LIST_FIXTURE,
					message: "Progreso obtenido correctamente",
				});
			}),
		);

		const { result, queryClient } = renderHookWithQueryClient(() =>
			useBudgetsProgress({ status: "ACTIVE", categoryId: "cat_1" }),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		await waitFor(() =>
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: NOTIFICATIONS_QUERY_KEY,
			}),
		);

		expect(result.current.data).toEqual(BUDGET_PROGRESS_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
		expect(requestedUrl?.searchParams.get("categoryId")).toBe("cat_1");
	});

	test("normaliza el error 403 y no invalida notificaciones", async () => {
		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/progress`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		const { result, queryClient } = renderHookWithQueryClient(() =>
			useBudgetsProgress(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No tienes permiso para hacer esto en este espacio.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
