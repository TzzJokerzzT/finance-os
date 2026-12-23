// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { waitFor } from "@testing-library/react";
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

import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import { TRANSACTION_LIST_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import {
	TRANSACTIONS_QUERY_KEY,
	transactionDetailQueryKey,
	transactionsListQueryKey,
	useTransactions,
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

describe("query keys de movimientos", () => {
	test("deriva listado y detalle del prefijo propio", () => {
		expect(TRANSACTIONS_QUERY_KEY).toEqual(["transactions"]);
		expect(transactionsListQueryKey({ type: "EXPENSE" })).toEqual([
			"transactions",
			"list",
			{ type: "EXPENSE" },
		]);
		expect(transactionDetailQueryKey("txn_1")).toEqual([
			"transactions",
			"detail",
			"txn_1",
		]);
	});
});

describe("useTransactions", () => {
	test("carga el listado con sus parámetros y expone items y cursor", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: TRANSACTION_LIST_FIXTURE,
					message: "Movimientos obtenidos correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useTransactions({ type: "EXPENSE", limit: 20, cursor: "cur_1" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(TRANSACTION_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("type")).toBe("EXPENSE");
		expect(requestedUrl?.searchParams.get("limit")).toBe("20");
		expect(requestedUrl?.searchParams.get("cursor")).toBe("cur_1");
	});

	test("normaliza el error 401 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useTransactions());

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
	});
});
