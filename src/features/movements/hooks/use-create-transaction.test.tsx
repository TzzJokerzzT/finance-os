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
import { TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import type { CreateTransactionPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { useCreateTransaction } from "./use-create-transaction";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

const PAYLOAD: CreateTransactionPayload = {
	type: "EXPENSE",
	accountId: "acc_1",
	categoryId: "cat_1",
	amount: 1500000,
	occurredAt: "2024-12-31T00:00:00.000Z",
	description: "Compra de mercado",
};

function deferred(): { promise: Promise<void>; release: () => void } {
	let release = () => {
		// Se reemplaza cuando la promesa se construye.
	};
	const promise = new Promise<void>((resolve) => {
		release = () => {
			resolve();
		};
	});

	return { promise, release };
}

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

describe("useCreateTransaction", () => {
	test("envía el alta, marca el envío en vuelo e invalida movimientos y cuentas", async () => {
		const gate = deferred();
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				await gate.promise;
				return HttpResponse.json(
					{
						status: "success",
						data: TRANSACTION_FIXTURE,
						message: "Movimiento creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		expect(result.current.isPending).toBe(false);

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isPending).toBe(true));

		gate.release();

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual(PAYLOAD);
		expect(result.current.data).toEqual(TRANSACTION_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("normaliza SAME_ACCOUNT_TRANSFER al campo destino y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "SAME_ACCOUNT_TRANSFER", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				...PAYLOAD,
				type: "TRANSFER",
				categoryId: undefined,
				destinationAccountId: "acc_1",
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {
				destinationAccountId:
					"La cuenta de origen y la de destino no pueden ser la misma.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
