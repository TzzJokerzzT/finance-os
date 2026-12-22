// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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
import { createTestQueryClient } from "@/src/test/render";

import { ACCOUNTS_ENDPOINT } from "../services/account-service";
import type { Account, AccountListData } from "../utils/types";
import {
	ACCOUNTS_QUERY_KEY,
	accountDetailQueryKey,
	accountsListQueryKey,
} from "./use-accounts";
import { useUpdateAccount } from "./use-update-account";

const ACCOUNT: Account = {
	id: "acc_1",
	workspaceId: "ws_1",
	ledgerAccountId: "led_1",
	name: "Ahorro principal",
	institution: "Bancolombia",
	type: "SAVINGS",
	nature: "ASSET",
	currency: "COP",
	initialBalance: 1500000,
	currentBalance: 1750000,
	openedAt: "2024-01-15T00:00:00.000Z",
	isActive: true,
	creditLimit: null,
	availableCredit: null,
	billingDay: null,
	paymentDueDay: null,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

const LIST: AccountListData = {
	items: [ACCOUNT],
	pagination: { total: 1, limit: 20, offset: 0 },
};

function renderUpdateHook() {
	const queryClient = createTestQueryClient();

	const hook = renderHook(() => useUpdateAccount(), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});

	return { ...hook, queryClient };
}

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

describe("useUpdateAccount", () => {
	test("hace PATCH parcial, actualiza el detalle e invalida el listado", async () => {
		const updated = { ...ACCOUNT, name: "Ahorro renovado" };
		const payload = { name: "Ahorro renovado" };
		let body: unknown;
		const { result, queryClient } = renderUpdateHook();

		queryClient.setQueryData(accountsListQueryKey(), LIST);
		queryClient.setQueryData(accountDetailQueryKey(ACCOUNT.id), ACCOUNT);

		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${ACCOUNTS_ENDPOINT}/acc_1`), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json({
					status: "success",
					data: updated,
					message: "Cuenta actualizada correctamente",
				});
			}),
		);

		act(() => {
			result.current.mutate({ id: ACCOUNT.id, payload });
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual(payload);
		expect(result.current.data).toEqual(updated);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
		expect(queryClient.getQueryData(accountDetailQueryKey(ACCOUNT.id))).toEqual(
			updated,
		);
	});

	test("normaliza un 403 a un mensaje en español y no invalida la caché", async () => {
		const { result, queryClient } = renderUpdateHook();
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${ACCOUNTS_ENDPOINT}/acc_1`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Prohibido",
					},
					{ status: 403 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				id: ACCOUNT.id,
				payload: { name: "Ahorro renovado" },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No tienes permiso para hacer esto en este espacio.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});

	test("un 400 con campos llega mapeado al formulario", async () => {
		const { result } = renderUpdateHook();

		server.use(
			http.patch(apiUrl(`${ACCOUNTS_ENDPOINT}/acc_1`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Revisa los datos.",
						errors: {
							code: "VALIDATION_ERROR",
							fields: { name: "El nombre es obligatorio." },
						},
					},
					{ status: 400 },
				),
			),
		);

		act(() => {
			result.current.mutate({ id: ACCOUNT.id, payload: { name: "" } });
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: { name: "El nombre es obligatorio." },
			message: "Revisa los datos.",
		});
	});
});
