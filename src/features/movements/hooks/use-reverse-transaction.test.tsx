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

import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import { REVERSE_TRANSACTION_DATA_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useReverseTransaction } from "./use-reverse-transaction";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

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

describe("useReverseTransaction", () => {
	test("envía el motivo, devuelve la reversión e invalida movimientos y cuentas", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useReverseTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/reverse`),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json({
						status: "success",
						data: REVERSE_TRANSACTION_DATA_FIXTURE,
						message: "Movimiento revertido correctamente",
					});
				},
			),
		);

		act(() => {
			result.current.mutate({
				id: "txn_1",
				payload: { reason: "Cargo duplicado" },
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({ reason: "Cargo duplicado" });
		expect(result.current.data).toEqual(REVERSE_TRANSACTION_DATA_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("normaliza TRANSACTION_ALREADY_REVERSED sin invalidar", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useReverseTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/reverse`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "TRANSACTION_ALREADY_REVERSED", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				id: "txn_1",
				payload: { reason: "Cargo duplicado" },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "El movimiento ya fue revertido.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
