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
import { renderHookWithQueryClient } from "./test-harness";
import { usePublishTransaction } from "./use-publish-transaction";
import {
	TRANSACTIONS_QUERY_KEY,
	transactionDetailQueryKey,
} from "./use-transactions";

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

describe("usePublishTransaction", () => {
	test("publica el borrador, actualiza el detalle e invalida movimientos y cuentas", async () => {
		const published = { ...TRANSACTION_FIXTURE, status: "POSTED" as const };
		const { result, queryClient } = renderHookWithQueryClient(() =>
			usePublishTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		queryClient.setQueryData(transactionDetailQueryKey("txn_1"), {
			...TRANSACTION_FIXTURE,
			status: "DRAFT",
		});

		server.use(
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/publish`), () =>
				HttpResponse.json({
					status: "success",
					data: published,
					message: "Movimiento publicado correctamente",
				}),
			),
		);

		act(() => {
			result.current.mutate("txn_1");
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(published);
		expect(
			queryClient.getQueryData(transactionDetailQueryKey("txn_1")),
		).toEqual(published);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("normaliza INVALID_TRANSACTION_TRANSITION y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			usePublishTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/publish`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "INVALID_TRANSACTION_TRANSITION", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate("txn_1");
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "El movimiento no admite esa operación en su estado actual.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
