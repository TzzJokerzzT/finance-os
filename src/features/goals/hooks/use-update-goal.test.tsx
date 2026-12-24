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

import { GOALS_ENDPOINT } from "../services/goal-service";
import { GOAL_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { GOALS_QUERY_KEY, goalDetailQueryKey } from "./use-goals";
import { useUpdateGoal } from "./use-update-goal";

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

describe("useUpdateGoal", () => {
	test("envía el PATCH, actualiza el detalle e invalida metas", async () => {
		const updated = { ...GOAL_FIXTURE, name: "Viaje a Europa" };
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateGoal(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${GOALS_ENDPOINT}/goal_1`), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json({
					status: "success",
					data: updated,
					message: "Meta actualizada correctamente",
				});
			}),
		);

		act(() => {
			result.current.mutate({
				id: "goal_1",
				payload: { name: "Viaje a Europa" },
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({ name: "Viaje a Europa" });
		expect(result.current.data).toEqual(updated);
		expect(queryClient.getQueryData(goalDetailQueryKey("goal_1"))).toEqual(
			updated,
		);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: GOALS_QUERY_KEY,
		});
	});

	test("normaliza SAVINGS_GOAL_NOT_FOUND y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateGoal(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${GOALS_ENDPOINT}/missing`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "SAVINGS_GOAL_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				id: "missing",
				payload: { status: "CANCELLED" },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No encontramos la meta de ahorro solicitada.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
