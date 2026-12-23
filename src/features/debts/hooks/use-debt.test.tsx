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

import { DEBTS_ENDPOINT } from "../services/debt-service";
import { DEBT_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useDebt } from "./use-debt";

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

describe("useDebt", () => {
	test("carga el detalle de la deuda", async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return HttpResponse.json({
					status: "success",
					data: DEBT_FIXTURE,
					message: "Deuda obtenida correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() => useDebt("debt_1"));

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(DEBT_FIXTURE);
		expect(requestedPath).toBe(`${DEBTS_ENDPOINT}/debt_1`);
	});

	test("normaliza DEBT_NOT_FOUND a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/missing`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "DEBT_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useDebt("missing"));

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No encontramos la deuda solicitada.",
		});
	});

	test("sin id no dispara la petición", () => {
		const { result } = renderHookWithQueryClient(() => useDebt(null));

		expect(result.current.fetchStatus).toBe("idle");
		expect(result.current.isPending).toBe(true);
	});
});
