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
import { TRANSACTIONS_QUERY_KEY } from "@/src/features/movements/hooks/use-transactions";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { DEBTS_ENDPOINT } from "../services/debt-service";
import { DEBT_PAYMENT_FIXTURE } from "../utils/test-fixtures";
import type { RegisterDebtPaymentPayload } from "../utils/types";
import { renderHookWithQueryClient } from "./test-harness";
import { DEBTS_QUERY_KEY } from "./use-debts";
import { useRegisterDebtPayment } from "./use-register-debt-payment";

const PAYLOAD: RegisterDebtPaymentPayload = {
	sourceAccountId: "acc_1",
	principalAmount: 200000,
	interestAmount: 40000,
	insuranceAmount: 10000,
	feesAmount: 0,
	occurredAt: "2026-03-01T00:00:00.000Z",
};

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

describe("useRegisterDebtPayment", () => {
	test("registra el pago e invalida deudas, cuentas y movimientos", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useRegisterDebtPayment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(
				apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json(
						{
							status: "success",
							data: DEBT_PAYMENT_FIXTURE,
							message: "Pago registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		act(() => {
			result.current.mutate({ id: "debt_1", payload: PAYLOAD });
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual(PAYLOAD);
		expect(result.current.data).toEqual(DEBT_PAYMENT_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: DEBTS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
	});

	test("normaliza DEBT_PAYMENT_EXCEEDS_PRINCIPAL y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useRegisterDebtPayment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: {
							code: "DEBT_PAYMENT_EXCEEDS_PRINCIPAL",
							fields: null,
						},
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate({ id: "debt_1", payload: PAYLOAD });
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {
				principalAmount:
					"El capital del pago no puede superar el saldo pendiente de la deuda.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
