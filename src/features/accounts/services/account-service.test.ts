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

import type { Account } from "../utils/types";
import {
	ACCOUNTS_ENDPOINT,
	createAccount,
	getAccount,
	listAccounts,
	updateAccount,
} from "./account-service";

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

describe("listAccounts", () => {
	test(`hace GET ${ACCOUNTS_ENDPOINT} con filtros y paginación y devuelve data.data`, async () => {
		let requestedUrl: URL | undefined;
		const pagination = { total: 12, limit: 10, offset: 20 };

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success({ items: [ACCOUNT], pagination });
			}),
		);

		const result = await listAccounts({
			type: "SAVINGS",
			includeInactive: true,
			limit: 10,
			offset: 20,
		});

		expect(requestedUrl?.pathname).toBe(ACCOUNTS_ENDPOINT);
		expect(requestedUrl?.searchParams.get("type")).toBe("SAVINGS");
		expect(requestedUrl?.searchParams.get("includeInactive")).toBe("true");
		expect(requestedUrl?.searchParams.get("limit")).toBe("10");
		expect(requestedUrl?.searchParams.get("offset")).toBe("20");
		expect(result).toEqual({ items: [ACCOUNT], pagination });
	});

	test("sin parámetros no agrega filtros a la consulta", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success({
					items: [],
					pagination: { total: 0, limit: 20, offset: 0 },
				});
			}),
		);

		const result = await listAccounts();

		expect(requestedUrl?.search).toBe("");
		expect(result.items).toEqual([]);
	});
});

describe("createAccount", () => {
	test(`hace POST ${ACCOUNTS_ENDPOINT} con el cuerpo y devuelve la cuenta (201)`, async () => {
		const payload = {
			name: "Ahorro principal",
			type: "SAVINGS" as const,
			institution: "Bancolombia",
			currency: "COP" as const,
			initialBalance: 1500000,
			openedAt: "2024-01-15T00:00:00.000Z",
		};
		let body: unknown;

		server.use(
			http.post(apiUrl(ACCOUNTS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return success(ACCOUNT, "Cuenta creada correctamente");
			}),
		);

		const result = await createAccount(payload);

		expect(body).toEqual(payload);
		expect(result).toEqual(ACCOUNT);
	});
});

describe("getAccount", () => {
	test(`hace GET ${ACCOUNTS_ENDPOINT}/{id} y devuelve la cuenta`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${ACCOUNTS_ENDPOINT}/acc_1`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(ACCOUNT);
			}),
		);

		const result = await getAccount("acc_1");

		expect(requestedPath).toBe(`${ACCOUNTS_ENDPOINT}/acc_1`);
		expect(result).toEqual(ACCOUNT);
	});
});

describe("updateAccount", () => {
	test(`hace PATCH ${ACCOUNTS_ENDPOINT}/{id} parcial y devuelve la cuenta`, async () => {
		const updated = { ...ACCOUNT, name: "Ahorro renovado", isActive: false };
		const payload = { name: "Ahorro renovado", isActive: false };
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.patch(apiUrl(`${ACCOUNTS_ENDPOINT}/acc_1`), async ({ request }) => {
				method = request.method;
				body = await request.json();
				return success(updated);
			}),
		);

		const result = await updateAccount("acc_1", payload);

		expect(method).toBe("PATCH");
		expect(body).toEqual(payload);
		expect(result).toEqual(updated);
	});
});

describe("errores de cuentas", () => {
	test("deja pasar el error de axios de un 409 sin traducirlo", async () => {
		const errorBody = {
			status: "error",
			data: null,
			message: "Ya existe una cuenta con ese nombre.",
			errors: {
				code: "CONFLICT",
				fields: { name: "Ya existe una cuenta con ese nombre." },
			},
		};

		server.use(
			http.post(apiUrl(ACCOUNTS_ENDPOINT), () =>
				HttpResponse.json(errorBody, { status: 409 }),
			),
		);

		const error = await createAccount({
			name: "Ahorro principal",
			type: "SAVINGS",
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
		expect(error.response?.data).toEqual(errorBody);
	});

	test("deja pasar el error de axios de un 401 en el listado", async () => {
		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const error = await listAccounts().catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(401);
	});
});
