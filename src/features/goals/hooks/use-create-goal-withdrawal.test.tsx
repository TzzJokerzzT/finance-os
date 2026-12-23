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
import { GOAL_WITHDRAWAL_FIXTURE } from "../utils/test-fixtures";
import type { CreateGoalWithdrawalPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { useCreateGoalWithdrawal } from "./use-create-goal-withdrawal";
import { GOALS_QUERY_KEY } from "./use-goals";

const PAYLOAD: CreateGoalWithdrawalPayload = {
	amount: 200000,
	occurredAt: "2026-04-01T00:00:00.000Z",
	destinationAccountId: "acc_2",
	notes: "Retiro parcial",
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

describe("useCreateGoalWithdrawal", () => {
	test("registra el retiro e invalida metas, cuentas y movimientos", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateGoalWithdrawal(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl(`${GOALS_ENDPOINT}/goal_1/withdrawals`),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json(
						{
							status: "success",
							data: GOAL_WITHDRAWAL_FIXTURE,
							message: "Retiro registrado correctamente",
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
		expect(result.current.data).toEqual(GOAL_WITHDRAWAL_FIXTURE);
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

	test("normaliza GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateGoalWithdrawal(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${GOALS_ENDPOINT}/goal_1/withdrawals`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: {
							code: "GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED",
							fields: null,
						},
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
				amount: "El retiro no puede superar el monto acumulado de la meta.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});

	test("inyecta una clave de idempotencia estable y la renueva tras el éxito", async () => {
		const bodies: CreateGoalWithdrawalPayload[] = [];
		let attempts = 0;
		const { result } = renderHookWithQueryClient(() =>
			useCreateGoalWithdrawal(),
		);

		server.use(
			http.post(
				apiUrl(`${GOALS_ENDPOINT}/goal_w_retry/withdrawals`),
				async ({ request }) => {
					bodies.push((await request.json()) as CreateGoalWithdrawalPayload);
					attempts += 1;
					if (attempts === 1) {
						return HttpResponse.json(null, { status: 500 });
					}
					return HttpResponse.json(
						{
							status: "success",
							data: GOAL_WITHDRAWAL_FIXTURE,
							message: "Retiro registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		for (let attempt = 0; attempt < 3; attempt += 1) {
			act(() => {
				result.current.mutate({ id: "goal_w_retry", payload: PAYLOAD });
			});
			await waitFor(() => expect(attempts).toBe(attempt + 1));
		}

		expect(bodies).toHaveLength(3);
		expect(bodies[0].idempotencyKey).toBeTruthy();
		expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
		expect(bodies[2].idempotencyKey).not.toBe(bodies[0].idempotencyKey);
	});
});
