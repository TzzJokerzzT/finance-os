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
import { DEBT_LIST_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import {
	DEBTS_QUERY_KEY,
	debtAmortizationQueryKey,
	debtDetailQueryKey,
	debtPaymentsQueryKey,
	debtsListQueryKey,
	useDebts,
} from "./use-debts";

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

describe("query keys de deudas", () => {
	test("deriva listado, detalle, pagos y amortización del prefijo propio", () => {
		expect(DEBTS_QUERY_KEY).toEqual(["debts"]);
		expect(debtsListQueryKey({ status: "ACTIVE" })).toEqual([
			"debts",
			"list",
			{ status: "ACTIVE" },
		]);
		expect(debtDetailQueryKey("debt_1")).toEqual(["debts", "detail", "debt_1"]);
		expect(debtPaymentsQueryKey("debt_1")).toEqual([
			"debts",
			"payments",
			"debt_1",
		]);
		expect(debtAmortizationQueryKey("debt_1")).toEqual([
			"debts",
			"amortization",
			"debt_1",
		]);
	});
});

describe("useDebts", () => {
	test("carga el listado con sus parámetros y expone items", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(DEBTS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: DEBT_LIST_FIXTURE,
					message: "Deudas obtenidas correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useDebts({ status: "ACTIVE" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(DEBT_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
	});

	test("normaliza el error 401 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(DEBTS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useDebts());

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
	});
});
