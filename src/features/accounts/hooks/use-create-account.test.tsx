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
import type { Account, CreateAccountPayload } from "../utils/types";
import { ACCOUNTS_QUERY_KEY } from "./use-accounts";
import { useCreateAccount } from "./use-create-account";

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
	currentBalance: 1500000,
	openedAt: "2024-01-15T00:00:00.000Z",
	isActive: true,
	creditLimit: null,
	availableCredit: null,
	billingDay: null,
	paymentDueDay: null,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

const PAYLOAD: CreateAccountPayload = {
	name: "Ahorro principal",
	type: "SAVINGS",
	institution: "Bancolombia",
	currency: "COP",
	initialBalance: 1500000,
};

const NETWORK_MESSAGE =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";

function deferred(): { promise: Promise<void>; release: () => void } {
	let release = () => {
		// Se reemplaza cuando la promesa se construye.
	};
	const promise = new Promise<void>((resolve) => {
		release = () => {
			resolve();
		};
	});

	return { promise, release };
}

function renderCreateHook() {
	const queryClient = createTestQueryClient();

	const hook = renderHook(() => useCreateAccount(), {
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

describe("useCreateAccount", () => {
	test("envía el alta, marca el envío en vuelo e invalida la caché de cuentas", async () => {
		const gate = deferred();
		let body: unknown;
		const { result, queryClient } = renderCreateHook();
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(ACCOUNTS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				await gate.promise;
				return HttpResponse.json(
					{
						status: "success",
						data: ACCOUNT,
						message: "Cuenta creada correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		expect(result.current.isPending).toBe(false);

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isPending).toBe(true));

		gate.release();

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual(PAYLOAD);
		expect(result.current.data).toEqual(ACCOUNT);
		expect(result.current.isPending).toBe(false);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ACCOUNTS_QUERY_KEY,
		});
	});

	test("normaliza el 409 a fieldErrors.name", async () => {
		const { result } = renderCreateHook();

		server.use(
			http.post(apiUrl(ACCOUNTS_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: {
							code: "CONFLICT",
							fields: { name: "Ya existe una cuenta con ese nombre." },
						},
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error?.fieldErrors).toEqual({
			name: "Ya existe una cuenta con ese nombre.",
		});
		expect(result.current.isPending).toBe(false);
	});

	test("un fallo de red llega con el aviso de conexión", async () => {
		const { result } = renderCreateHook();

		server.use(
			http.post(apiUrl(ACCOUNTS_ENDPOINT), () => HttpResponse.error()),
		);

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: NETWORK_MESSAGE,
		});
		expect(result.current.isPending).toBe(false);
	});
});
