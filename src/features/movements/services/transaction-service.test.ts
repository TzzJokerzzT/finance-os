// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { isAxiosError } from "axios";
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

import {
	REVERSE_TRANSACTION_DATA_FIXTURE,
	TRANSACTION_FIXTURE,
	TRANSACTION_LIST_FIXTURE,
} from "../utils/test-fixtures";
import type {
	AdjustBalancePayload,
	CreateTransactionPayload,
	ReverseTransactionPayload,
	UpdateDraftPayload,
} from "../utils/types";
import {
	adjustAccountBalance,
	createTransaction,
	discardDraftTransaction,
	getTransaction,
	listTransactions,
	publishTransaction,
	reverseTransaction,
	TRANSACTIONS_ENDPOINT,
	updateDraftTransaction,
} from "./transaction-service";

function success<T>(data: T, message = "Operación exitosa") {
	return HttpResponse.json({ status: "success", data, message });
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

describe("listTransactions", () => {
	test(`hace GET ${TRANSACTIONS_ENDPOINT} con filtros, orden y cursor`, async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(TRANSACTION_LIST_FIXTURE);
			}),
		);

		const result = await listTransactions({
			from: "2024-12-01T00:00:00.000Z",
			to: "2024-12-31T23:59:59.999Z",
			type: "EXPENSE",
			accountId: "acc_1",
			categoryId: "cat_1",
			status: "POSTED",
			search: "mercado",
			sortBy: "amount",
			sortDir: "asc",
			limit: 50,
			cursor: "cur_1",
		});

		expect(requestedUrl?.pathname).toBe(TRANSACTIONS_ENDPOINT);
		expect(requestedUrl?.searchParams.get("from")).toBe(
			"2024-12-01T00:00:00.000Z",
		);
		expect(requestedUrl?.searchParams.get("to")).toBe(
			"2024-12-31T23:59:59.999Z",
		);
		expect(requestedUrl?.searchParams.get("type")).toBe("EXPENSE");
		expect(requestedUrl?.searchParams.get("accountId")).toBe("acc_1");
		expect(requestedUrl?.searchParams.get("categoryId")).toBe("cat_1");
		expect(requestedUrl?.searchParams.get("status")).toBe("POSTED");
		expect(requestedUrl?.searchParams.get("search")).toBe("mercado");
		expect(requestedUrl?.searchParams.get("sortBy")).toBe("amount");
		expect(requestedUrl?.searchParams.get("sortDir")).toBe("asc");
		expect(requestedUrl?.searchParams.get("limit")).toBe("50");
		expect(requestedUrl?.searchParams.get("cursor")).toBe("cur_1");
		expect(result).toEqual(TRANSACTION_LIST_FIXTURE);
	});

	test("sin parámetros no agrega filtros a la consulta", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success({ items: [], nextCursor: null });
			}),
		);

		const result = await listTransactions();

		expect(requestedUrl?.search).toBe("");
		expect(result).toEqual({ items: [], nextCursor: null });
	});

	test("deja pasar el error de axios de un 401", async () => {
		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const error = await listTransactions().catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(401);
	});
});

describe("getTransaction", () => {
	test(`hace GET ${TRANSACTIONS_ENDPOINT}/{id} y devuelve el movimiento`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(TRANSACTION_FIXTURE);
			}),
		);

		const result = await getTransaction("txn_1");

		expect(requestedPath).toBe(`${TRANSACTIONS_ENDPOINT}/txn_1`);
		expect(result).toEqual(TRANSACTION_FIXTURE);
	});

	test("deja pasar el 404 TRANSACTION_NOT_FOUND", async () => {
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

		const error = await getTransaction("missing").catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(404);
	});
});

describe("createTransaction", () => {
	test(`hace POST ${TRANSACTIONS_ENDPOINT} con el cuerpo y devuelve el movimiento (201)`, async () => {
		const payload: CreateTransactionPayload = {
			type: "EXPENSE",
			accountId: "acc_1",
			categoryId: "cat_1",
			amount: 1500000,
			occurredAt: "2024-12-31T00:00:00.000Z",
			description: "Compra de mercado",
			notes: "sin factura",
		};
		let body: unknown;

		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: TRANSACTION_FIXTURE,
						message: "Movimiento creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const result = await createTransaction(payload);

		expect(body).toEqual(payload);
		expect(result).toEqual(TRANSACTION_FIXTURE);
	});

	test("deja pasar el 400 SAME_ACCOUNT_TRANSFER", async () => {
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "SAME_ACCOUNT_TRANSFER", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		const error = await createTransaction({
			type: "TRANSFER",
			accountId: "acc_1",
			destinationAccountId: "acc_1",
			amount: 1000,
			occurredAt: "2024-12-31T00:00:00.000Z",
			description: "Traslado",
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(400);
	});
});

describe("updateDraftTransaction", () => {
	test(`hace PATCH ${TRANSACTIONS_ENDPOINT}/{id} parcial y devuelve el movimiento`, async () => {
		const updated = {
			...TRANSACTION_FIXTURE,
			status: "DRAFT" as const,
			description: "Compra corregida",
		};
		const payload: UpdateDraftPayload = { description: "Compra corregida" };
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.patch(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`),
				async ({ request }) => {
					method = request.method;
					body = await request.json();
					return success(updated);
				},
			),
		);

		const result = await updateDraftTransaction("txn_1", payload);

		expect(method).toBe("PATCH");
		expect(body).toEqual(payload);
		expect(result).toEqual(updated);
	});

	test("deja pasar el 409 TRANSACTION_IMMUTABLE", async () => {
		server.use(
			http.patch(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "TRANSACTION_IMMUTABLE", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		const error = await updateDraftTransaction("txn_1", {
			description: "Cambio",
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("discardDraftTransaction", () => {
	test(`hace DELETE ${TRANSACTIONS_ENDPOINT}/{id} y no devuelve cuerpo (204)`, async () => {
		let method: string | undefined;
		let path: string | undefined;

		server.use(
			http.delete(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), ({ request }) => {
				method = request.method;
				path = new URL(request.url).pathname;
				return new HttpResponse(null, { status: 204 });
			}),
		);

		const result = await discardDraftTransaction("txn_1");

		expect(method).toBe("DELETE");
		expect(path).toBe(`${TRANSACTIONS_ENDPOINT}/txn_1`);
		expect(result).toBeUndefined();
	});

	test("deja pasar el 409 TRANSACTION_IMMUTABLE", async () => {
		server.use(
			http.delete(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "TRANSACTION_IMMUTABLE", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		const error = await discardDraftTransaction("txn_1").catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("publishTransaction", () => {
	test(`hace POST ${TRANSACTIONS_ENDPOINT}/{id}/publish y devuelve el movimiento`, async () => {
		const published = { ...TRANSACTION_FIXTURE, status: "POSTED" as const };
		let method: string | undefined;
		let path: string | undefined;

		server.use(
			http.post(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/publish`),
				({ request }) => {
					method = request.method;
					path = new URL(request.url).pathname;
					return success(published);
				},
			),
		);

		const result = await publishTransaction("txn_1");

		expect(method).toBe("POST");
		expect(path).toBe(`${TRANSACTIONS_ENDPOINT}/txn_1/publish`);
		expect(result).toEqual(published);
	});

	test("deja pasar el 409 INVALID_TRANSACTION_TRANSITION", async () => {
		server.use(
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/publish`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "INVALID_TRANSACTION_TRANSITION", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		const error = await publishTransaction("txn_1").catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("reverseTransaction", () => {
	test(`hace POST ${TRANSACTIONS_ENDPOINT}/{id}/reverse y devuelve la reversión`, async () => {
		const payload: ReverseTransactionPayload = {
			reason: "Cargo duplicado",
			idempotencyKey: "rev-1",
		};
		let body: unknown;
		let path: string | undefined;

		server.use(
			http.post(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/reverse`),
				async ({ request }) => {
					path = new URL(request.url).pathname;
					body = await request.json();
					return success(REVERSE_TRANSACTION_DATA_FIXTURE);
				},
			),
		);

		const result = await reverseTransaction("txn_1", payload);

		expect(path).toBe(`${TRANSACTIONS_ENDPOINT}/txn_1/reverse`);
		expect(body).toEqual(payload);
		expect(result).toEqual(REVERSE_TRANSACTION_DATA_FIXTURE);
	});

	test("deja pasar el 409 TRANSACTION_ALREADY_REVERSED", async () => {
		server.use(
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/txn_1/reverse`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "TRANSACTION_ALREADY_REVERSED", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		const error = await reverseTransaction("txn_1", {
			reason: "Cargo duplicado",
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("adjustAccountBalance", () => {
	test("hace POST /api/v1/accounts/{id}/adjust y devuelve el ajuste", async () => {
		const adjusted = {
			...TRANSACTION_FIXTURE,
			id: "txn_adjust",
			type: "ADJUSTMENT" as const,
			categoryId: null,
			reason: "Conciliación de efectivo",
		};
		const payload: AdjustBalancePayload = {
			targetBalance: -1500000,
			reason: "Conciliación de efectivo",
			occurredAt: "2024-12-31T00:00:00.000Z",
			idempotencyKey: "adj-1",
		};
		let body: unknown;
		let path: string | undefined;

		server.use(
			http.post(
				apiUrl("/api/v1/accounts/acc_1/adjust"),
				async ({ request }) => {
					path = new URL(request.url).pathname;
					body = await request.json();
					return success(adjusted);
				},
			),
		);

		const result = await adjustAccountBalance("acc_1", payload);

		expect(path).toBe("/api/v1/accounts/acc_1/adjust");
		expect(body).toEqual(payload);
		expect(result).toEqual(adjusted);
	});

	test("deja pasar el 400 ZERO_ADJUSTMENT_DELTA", async () => {
		server.use(
			http.post(apiUrl("/api/v1/accounts/acc_1/adjust"), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "ZERO_ADJUSTMENT_DELTA", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		const error = await adjustAccountBalance("acc_1", {
			targetBalance: 100,
			reason: "Conciliación",
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(400);
	});
});
