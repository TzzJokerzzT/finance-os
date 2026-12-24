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
import { DEBTS_QUERY_KEY, debtDetailQueryKey } from "./use-debts";
import { useUpdateDebt } from "./use-update-debt";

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

describe("useUpdateDebt", () => {
	test("envía el PATCH, actualiza el detalle e invalida deudas", async () => {
		const updated = { ...DEBT_FIXTURE, name: "Crédito renovado" };
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateDebt(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${DEBTS_ENDPOINT}/debt_1`), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json({
					status: "success",
					data: updated,
					message: "Deuda actualizada correctamente",
				});
			}),
		);

		act(() => {
			result.current.mutate({
				id: "debt_1",
				payload: { name: "Crédito renovado" },
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({ name: "Crédito renovado" });
		expect(result.current.data).toEqual(updated);
		expect(queryClient.getQueryData(debtDetailQueryKey("debt_1"))).toEqual(
			updated,
		);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: DEBTS_QUERY_KEY,
		});
	});

	test("normaliza DEBT_NOT_FOUND y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateDebt(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${DEBTS_ENDPOINT}/missing`), () =>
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

		act(() => {
			result.current.mutate({
				id: "missing",
				payload: { creditor: "Davivienda" },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No encontramos la deuda solicitada.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
