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
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useAdjustBalance } from "./use-adjust-balance";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

const ADJUSTED = {
	...TRANSACTION_FIXTURE,
	id: "txn_adjust",
	type: "ADJUSTMENT" as const,
	categoryId: null,
	reason: "Conciliación de efectivo",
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

describe("useAdjustBalance", () => {
	test("ajusta el saldo de la cuenta e invalida movimientos y cuentas", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useAdjustBalance(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl("/api/v1/accounts/acc_1/adjust"),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json({
						status: "success",
						data: ADJUSTED,
						message: "Ajuste registrado correctamente",
					});
				},
			),
		);

		act(() => {
			result.current.mutate({
				accountId: "acc_1",
				payload: {
					targetBalance: 0,
					reason: "Conciliación de efectivo",
				},
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({
			targetBalance: 0,
			reason: "Conciliación de efectivo",
		});
		expect(result.current.data).toEqual(ADJUSTED);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("normaliza ZERO_ADJUSTMENT_DELTA al saldo objetivo sin invalidar", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useAdjustBalance(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl("/api/v1/accounts/acc_1/adjust"), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "ZERO_ADJUSTMENT_DELTA", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				accountId: "acc_1",
				payload: {
					targetBalance: 100,
					reason: "Conciliación de efectivo",
				},
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {
				targetBalance: "El saldo objetivo debe ser distinto del saldo actual.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
