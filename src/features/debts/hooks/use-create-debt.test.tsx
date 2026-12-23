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
import { DEBT_FIXTURE } from "../utils/test-fixtures";
import type { CreateDebtPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { useCreateDebt } from "./use-create-debt";
import { DEBTS_QUERY_KEY } from "./use-debts";

const PAYLOAD: CreateDebtPayload = {
	name: "Crédito libre inversión",
	creditor: "Bancolombia",
	type: "PERSONAL_LOAN",
	initialPrincipal: 5000000,
	annualRateBps: 1940,
	interestMethod: "FRENCH",
	frequency: "MONTHLY",
	totalInstallments: 36,
	startDate: "2026-01-01T00:00:00.000Z",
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

describe("useCreateDebt", () => {
	test("envía el alta e invalida deudas", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateDebt(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(DEBTS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: DEBT_FIXTURE,
						message: "Deuda creada correctamente",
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
		expect(result.current.data).toEqual(DEBT_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: DEBTS_QUERY_KEY,
		});
	});

	test("normaliza DEBT_INVALID_CONFIG y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateDebt(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(DEBTS_ENDPOINT), () =>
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
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "La configuración de la deuda no es válida.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
