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

import { ACCOUNTS_QUERY_KEY } from "@/src/features/accounts/hooks/use-accounts";
import { TRANSACTIONS_QUERY_KEY } from "@/src/features/movements/hooks/use-transactions";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { GOALS_ENDPOINT } from "../services/goal-service";
import { GOAL_CONTRIBUTION_FIXTURE } from "../utils/test-fixtures";
import type { CreateGoalContributionPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { useCreateGoalContribution } from "./use-create-goal-contribution";
import { GOALS_QUERY_KEY } from "./use-goals";

const PAYLOAD: CreateGoalContributionPayload = {
	amount: 500000,
	occurredAt: "2026-03-01T00:00:00.000Z",
	sourceAccountId: "acc_1",
	notes: "Aporte marzo",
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

describe("useCreateGoalContribution", () => {
	test("registra el aporte e invalida metas, cuentas y movimientos", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateGoalContribution(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl(`${GOALS_ENDPOINT}/goal_1/contributions`),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json(
						{
							status: "success",
							data: GOAL_CONTRIBUTION_FIXTURE,
							message: "Aporte registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		act(() => {
			result.current.mutate({ id: "goal_1", payload: PAYLOAD });
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({
			...PAYLOAD,
			idempotencyKey: expect.any(String),
		});
		expect(result.current.data).toEqual(GOAL_CONTRIBUTION_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: GOALS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
	});

	test("normaliza GOAL_ALLOCATION_EXCEEDS_AVAILABLE y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateGoalContribution(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${GOALS_ENDPOINT}/goal_1/contributions`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "GOAL_ALLOCATION_EXCEEDS_AVAILABLE", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate({ id: "goal_1", payload: PAYLOAD });
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {
				amount: "El aporte supera el dinero disponible en la cuenta de origen.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});

	test("inyecta una clave de idempotencia estable y la renueva tras el éxito", async () => {
		const bodies: CreateGoalContributionPayload[] = [];
		let attempts = 0;
		const { result } = renderHookWithQueryClient(() =>
			useCreateGoalContribution(),
		);

		server.use(
			http.post(
				apiUrl(`${GOALS_ENDPOINT}/goal_retry/contributions`),
				async ({ request }) => {
					bodies.push((await request.json()) as CreateGoalContributionPayload);
					attempts += 1;
					if (attempts === 1) {
						return HttpResponse.json(null, { status: 500 });
					}
					return HttpResponse.json(
						{
							status: "success",
							data: GOAL_CONTRIBUTION_FIXTURE,
							message: "Aporte registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		for (let attempt = 0; attempt < 3; attempt += 1) {
			act(() => {
				result.current.mutate({ id: "goal_retry", payload: PAYLOAD });
			});
			await waitFor(() => expect(attempts).toBe(attempt + 1));
		}

		expect(bodies).toHaveLength(3);
		expect(bodies[0].idempotencyKey).toBeTruthy();
		expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
		expect(bodies[2].idempotencyKey).not.toBe(bodies[0].idempotencyKey);
	});
});
