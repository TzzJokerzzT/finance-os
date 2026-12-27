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
import { ACCOUNTS_ENDPOINT } from "@/src/features/accounts/services/account-service";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useCreditCardPayment } from "./use-credit-card-payment";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

const PATH = `${ACCOUNTS_ENDPOINT}/acc_3/credit-card/payment`;

beforeAll(() => listen());
beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});
afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});
afterAll(() => close());

describe("useCreditCardPayment (KAN-296)", () => {
	test("envía el pago al endpoint de tarjeta e invalida movimientos y cuentas", async () => {
		let body: unknown;
		let path = "";
		server.use(
			http.post(apiUrl(PATH), async ({ request }) => {
				body = await request.json();
				path = new URL(request.url).pathname;
				return HttpResponse.json(
					{
						status: "success",
						data: { ...TRANSACTION_FIXTURE, type: "CREDIT_CARD_PAYMENT" },
						message: "Pago de tarjeta registrado correctamente",
					},
					{ status: 201 },
				);
			}),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreditCardPayment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({
				accountId: "acc_3",
				payload: {
					sourceAccountId: "acc_1",
					amount: 200000,
					occurredAt: "2024-01-20T05:00:00.000Z",
					description: "Pago tarjeta",
				},
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(path).toBe("/api/v1/accounts/acc_3/credit-card/payment");
		expect(body).toEqual({
			sourceAccountId: "acc_1",
			amount: 200000,
			occurredAt: "2024-01-20T05:00:00.000Z",
			description: "Pago tarjeta",
		});
		expect(result.current.data?.type).toBe("CREDIT_CARD_PAYMENT");
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("mapea CREDIT_PAYMENT_EXCEEDS_DEBT al monto sin invalidar", async () => {
		server.use(
			http.post(apiUrl(PATH), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "CREDIT_PAYMENT_EXCEEDS_DEBT", fields: null },
					},
					{ status: 409 },
				),
			),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreditCardPayment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({
				accountId: "acc_3",
				payload: {
					sourceAccountId: "acc_1",
					amount: 9999999,
					occurredAt: "2024-01-20T05:00:00.000Z",
					description: "Pago excesivo",
				},
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error?.fieldErrors.amount).toBe(
			"El pago no puede superar la deuda actual de la tarjeta.",
		);
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
