// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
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
import type {
	Account,
	AccountListData,
	AccountListParams,
} from "../utils/types";
import { useAccounts } from "./use-accounts";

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
	pagination: { total: 1, limit: 5, offset: 10 },
};

function renderAccountsHook(params?: AccountListParams) {
	const queryClient = createTestQueryClient();

	return renderHook(() => useAccounts(params), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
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

describe("useAccounts", () => {
	test("carga el listado con sus parámetros y expone data y paginación", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: LIST,
					message: "Cuentas obtenidas correctamente",
				});
			}),
		);

		const { result } = renderAccountsHook({
			type: "SAVINGS",
			limit: 5,
			offset: 10,
		});

		expect(result.current.isPending).toBe(true);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(LIST);
		expect(requestedUrl?.searchParams.get("type")).toBe("SAVINGS");
		expect(requestedUrl?.searchParams.get("limit")).toBe("5");
		expect(requestedUrl?.searchParams.get("offset")).toBe("10");
	});

	test("normaliza el error 401 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const { result } = renderAccountsHook();

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
		expect(result.current.isPending).toBe(false);
	});
});
