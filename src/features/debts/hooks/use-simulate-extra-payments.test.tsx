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

import { DEBTS_ENDPOINT } from "../services/debt-service";
import { SIMULATION_FIXTURE } from "../utils/test-fixtures";
import type { SimulateExtraPaymentsPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { useSimulateExtraPayments } from "./use-simulate-extra-payments";

const PAYLOAD: SimulateExtraPaymentsPayload = {
	strategy: "REDUCE_TERM",
	oneTimeExtraAmount: 0,
	recurringExtraAmount: 150000,
	applyAtInstallment: 3,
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

describe("useSimulateExtraPayments", () => {
	test("envía la simulación y no invalida ninguna caché", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useSimulateExtraPayments(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl(`${DEBTS_ENDPOINT}/debt_1/simulate`),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json({
						status: "success",
						data: SIMULATION_FIXTURE,
						message: "Simulación calculada correctamente",
					});
				},
			),
		);

		act(() => {
			result.current.mutate({ id: "debt_1", payload: PAYLOAD });
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual(PAYLOAD);
		expect(result.current.data).toEqual(SIMULATION_FIXTURE);
		expect(invalidateSpy).not.toHaveBeenCalled();
	});

	test("normaliza DEBT_INVALID_CONFIG y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useSimulateExtraPayments(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${DEBTS_ENDPOINT}/debt_1/simulate`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "DEBT_INVALID_CONFIG", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				id: "debt_1",
				payload: { oneTimeExtraAmount: 0, recurringExtraAmount: 0 },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "La configuración de la deuda no es válida.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
