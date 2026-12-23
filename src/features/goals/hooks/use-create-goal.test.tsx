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
import type { CreateSavingsGoalPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { useCreateGoal } from "./use-create-goal";
import { GOALS_QUERY_KEY } from "./use-goals";

const PAYLOAD: CreateSavingsGoalPayload = {
	accountId: "acc_1",
	name: "Viaje a Japón",
	description: "Ahorro para el viaje",
	targetAmount: 5000000,
	targetDate: "2027-07-01T00:00:00.000Z",
	priority: "HIGH",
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

describe("useCreateGoal", () => {
	test("envía el alta e invalida metas", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateGoal(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(GOALS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: GOAL_FIXTURE,
						message: "Meta creada correctamente",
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
		expect(result.current.data).toEqual(GOAL_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: GOALS_QUERY_KEY,
		});
	});

	test("normaliza ACCOUNT_INACTIVE y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateGoal(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(GOALS_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "ACCOUNT_INACTIVE", fields: null },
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
			fieldErrors: { accountId: "La cuenta seleccionada está inactiva." },
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
