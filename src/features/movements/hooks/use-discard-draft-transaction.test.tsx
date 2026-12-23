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
import { useDiscardDraftTransaction } from "./use-discard-draft-transaction";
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

describe("useDiscardDraftTransaction", () => {
	test("descarta el borrador, limpia el detalle e invalida movimientos", async () => {
		let method: string | undefined;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useDiscardDraftTransaction(),
		);

		queryClient.setQueryData(
			transactionDetailQueryKey("txn_1"),
			TRANSACTION_FIXTURE,
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.delete(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), ({ request }) => {
				method = request.method;
				return new HttpResponse(null, { status: 204 });
			}),
		);

		act(() => {
			result.current.mutate("txn_1");
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(method).toBe("DELETE");
		expect(
			queryClient.getQueryData(transactionDetailQueryKey("txn_1")),
		).toBeUndefined();
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).not.toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("normaliza TRANSACTION_IMMUTABLE y conserva el detalle", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useDiscardDraftTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		queryClient.setQueryData(
			transactionDetailQueryKey("txn_1"),
			TRANSACTION_FIXTURE,
		);

		server.use(
			http.delete(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "TRANSACTION_IMMUTABLE", fields: null },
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
			message: "Solo los borradores se pueden editar o descartar.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
		expect(
			queryClient.getQueryData(transactionDetailQueryKey("txn_1")),
		).toEqual(TRANSACTION_FIXTURE);
	});
});
