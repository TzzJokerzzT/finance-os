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
import { TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useTransaction } from "./use-transaction";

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

describe("useTransaction", () => {
	test("carga el detalle del movimiento", async () => {
		server.use(
			http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), () =>
				HttpResponse.json({
					status: "success",
					data: TRANSACTION_FIXTURE,
					message: "Movimiento obtenido correctamente",
				}),
			),
		);

		const { result } = renderHookWithQueryClient(() => useTransaction("txn_1"));

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(TRANSACTION_FIXTURE);
	});

	test("normaliza el 404 TRANSACTION_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/missing`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "TRANSACTION_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useTransaction("missing"),
		);

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No encontramos el movimiento solicitado.",
		});
	});
});
