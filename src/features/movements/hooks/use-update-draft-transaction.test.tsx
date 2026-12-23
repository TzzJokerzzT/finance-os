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
import {
	TRANSACTIONS_QUERY_KEY,
	transactionDetailQueryKey,
} from "./use-transactions";
import { useUpdateDraftTransaction } from "./use-update-draft-transaction";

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

describe("useUpdateDraftTransaction", () => {
	test("hace PATCH parcial, actualiza el detalle e invalida movimientos", async () => {
		const updated = {
			...TRANSACTION_FIXTURE,
			status: "DRAFT" as const,
			description: "Compra corregida",
		};
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateDraftTransaction(),
		);

		queryClient.setQueryData(
			transactionDetailQueryKey("txn_1"),
			TRANSACTION_FIXTURE,
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json({
						status: "success",
						data: updated,
						message: "Borrador actualizado correctamente",
					});
				},
			),
		);

		act(() => {
			result.current.mutate({
				id: "txn_1",
				payload: { description: "Compra corregida" },
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({ description: "Compra corregida" });
		expect(result.current.data).toEqual(updated);
		expect(
			queryClient.getQueryData(transactionDetailQueryKey("txn_1")),
		).toEqual(updated);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).not.toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("normaliza TRANSACTION_IMMUTABLE y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateDraftTransaction(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), () =>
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
			result.current.mutate({
				id: "txn_1",
				payload: { description: "Cambio" },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Solo los borradores se pueden editar o descartar.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
