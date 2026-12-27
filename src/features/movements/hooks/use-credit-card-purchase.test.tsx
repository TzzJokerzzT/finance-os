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
import { useCreditCardPurchase } from "./use-credit-card-purchase";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

const PATH = `${ACCOUNTS_ENDPOINT}/acc_3/credit-card/purchase`;

beforeAll(() => listen());
beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});
afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});
afterAll(() => close());

describe("useCreditCardPurchase (KAN-296)", () => {
	test("envía la compra al endpoint de tarjeta e invalida movimientos y cuentas", async () => {
		let body: unknown;
		let path = "";
		server.use(
			http.post(apiUrl(PATH), async ({ request }) => {
				body = await request.json();
				path = new URL(request.url).pathname;
				return HttpResponse.json(
					{
						status: "success",
						data: { ...TRANSACTION_FIXTURE, type: "CREDIT_CARD_PURCHASE" },
						message: "Compra con tarjeta registrada correctamente",
					},
					{ status: 201 },
				);
			}),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreditCardPurchase(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({
				accountId: "acc_3",
				payload: {
					categoryId: "cat_market",
					amount: 350000,
					occurredAt: "2024-01-19T05:00:00.000Z",
					description: "Compra con tarjeta",
				},
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(path).toBe("/api/v1/accounts/acc_3/credit-card/purchase");
		expect(body).toEqual({
			categoryId: "cat_market",
			amount: 350000,
			occurredAt: "2024-01-19T05:00:00.000Z",
			description: "Compra con tarjeta",
		});
		expect(result.current.data?.type).toBe("CREDIT_CARD_PURCHASE");
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("mapea CREDIT_LIMIT_EXCEEDED al monto sin invalidar", async () => {
		server.use(
			http.post(apiUrl(PATH), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "CREDIT_LIMIT_EXCEEDED", fields: null },
					},
					{ status: 409 },
				),
			),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreditCardPurchase(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({
				accountId: "acc_3",
				payload: {
					categoryId: "cat_market",
					amount: 9999999,
					occurredAt: "2024-01-19T05:00:00.000Z",
					description: "Compra cara",
				},
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error?.fieldErrors.amount).toBe(
			"La compra supera el cupo disponible de la tarjeta.",
		);
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
