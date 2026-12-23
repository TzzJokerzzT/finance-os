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
	AMORTIZATION_FIXTURE,
	DEBT_FIXTURE,
	DEBT_LIST_FIXTURE,
	DEBT_PAYMENT_FIXTURE,
	DEBT_PAYMENT_LIST_FIXTURE,
	SIMULATION_FIXTURE,
} from "../utils/test-fixtures";
import type {
	CreateDebtPayload,
	RegisterDebtPaymentPayload,
	SimulateExtraPaymentsPayload,
	UpdateDebtPayload,
} from "../utils/types";
import {
	createDebt,
	DEBTS_ENDPOINT,
	getDebt,
	getDebtAmortization,
	listDebtPayments,
	listDebts,
	registerDebtPayment,
	simulateExtraPayments,
	updateDebt,
} from "./debt-service";

function success<T>(data: T, message = "Operación exitosa") {
	return HttpResponse.json({ status: "success", data, message });
}

function errorBody(code: string, fields: unknown = null) {
	return {
		status: "error",
		data: null,
		message: "",
		errors: { code, fields },
	};
}

async function expectAxiosStatus(
	request: Promise<unknown>,
	status: number,
): Promise<void> {
	const error = await request.catch((thrown: unknown) => thrown);

	if (!isAxiosError(error)) {
		throw new Error("El servicio debe rechazar con el error de axios.");
	}

	expect(error.response?.status).toBe(status);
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

describe("listDebts", () => {
	test(`hace GET ${DEBTS_ENDPOINT} con filtro de estado y devuelve items`, async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(DEBTS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(DEBT_LIST_FIXTURE);
			}),
		);

		const result = await listDebts({ status: "ACTIVE" });

		expect(requestedUrl?.pathname).toBe(DEBTS_ENDPOINT);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
		expect(result).toEqual(DEBT_LIST_FIXTURE);
	});

	test("sin parámetros no agrega filtros", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(DEBTS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success({ items: [] });
			}),
		);

		const result = await listDebts();

		expect(requestedUrl?.search).toBe("");
		expect(result).toEqual({ items: [] });
	});

	test("deja pasar el error de axios de un 401", async () => {
		server.use(
			http.get(apiUrl(DEBTS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		await expectAxiosStatus(listDebts(), 401);
	});
});

describe("getDebt", () => {
	test(`hace GET ${DEBTS_ENDPOINT}/{id}`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(DEBT_FIXTURE);
			}),
		);

		const result = await getDebt("debt_1");

		expect(requestedPath).toBe(`${DEBTS_ENDPOINT}/debt_1`);
		expect(result).toEqual(DEBT_FIXTURE);
	});

	test("deja pasar el 404 DEBT_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/missing`), () =>
				HttpResponse.json(errorBody("DEBT_NOT_FOUND"), { status: 404 }),
			),
		);

		await expectAxiosStatus(getDebt("missing"), 404);
	});
});

describe("createDebt", () => {
	test(`hace POST ${DEBTS_ENDPOINT} con el cuerpo y devuelve la deuda (201)`, async () => {
		const payload: CreateDebtPayload = {
			name: "Crédito libre inversión",
			creditor: "Bancolombia",
			type: "PERSONAL_LOAN",
			currency: "COP",
			initialPrincipal: 5000000,
			annualRateBps: 1940,
			interestMethod: "FRENCH",
			installmentAmount: 250000,
			frequency: "MONTHLY",
			totalInstallments: 36,
			startDate: "2026-01-01T00:00:00.000Z",
		};
		let body: unknown;

		server.use(
			http.post(apiUrl(DEBTS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: DEBT_FIXTURE,
						message: "Deuda creada correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const result = await createDebt(payload);

		expect(body).toEqual(payload);
		expect(result).toEqual(DEBT_FIXTURE);
	});

	test("deja pasar el 400 DEBT_INVALID_CONFIG", async () => {
		server.use(
			http.post(apiUrl(DEBTS_ENDPOINT), () =>
				HttpResponse.json(errorBody("DEBT_INVALID_CONFIG"), { status: 400 }),
			),
		);

		await expectAxiosStatus(
			createDebt({
				name: "Crédito libre inversión",
				creditor: "Bancolombia",
				type: "PERSONAL_LOAN",
				initialPrincipal: 5000000,
				annualRateBps: 1940,
				interestMethod: "ZERO_INTEREST",
				frequency: "MONTHLY",
				totalInstallments: 36,
				startDate: "2026-01-01T00:00:00.000Z",
			}),
			400,
		);
	});
});

describe("updateDebt", () => {
	test(`hace PATCH ${DEBTS_ENDPOINT}/{id} parcial`, async () => {
		const updated = { ...DEBT_FIXTURE, name: "Crédito renovado" };
		const payload: UpdateDebtPayload = { name: "Crédito renovado" };
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.patch(apiUrl(`${DEBTS_ENDPOINT}/debt_1`), async ({ request }) => {
				method = request.method;
				body = await request.json();
				return success(updated);
			}),
		);

		const result = await updateDebt("debt_1", payload);

		expect(method).toBe("PATCH");
		expect(body).toEqual(payload);
		expect(result).toEqual(updated);
	});

	test("deja pasar el 409 DEBT_NOT_ACTIVE", async () => {
		server.use(
			http.patch(apiUrl(`${DEBTS_ENDPOINT}/debt_1`), () =>
				HttpResponse.json(errorBody("DEBT_NOT_ACTIVE"), { status: 409 }),
			),
		);

		await expectAxiosStatus(updateDebt("debt_1", { status: "CANCELLED" }), 409);
	});
});

describe("listDebtPayments", () => {
	test(`hace GET ${DEBTS_ENDPOINT}/{id}/payments`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(DEBT_PAYMENT_LIST_FIXTURE);
			}),
		);

		const result = await listDebtPayments("debt_1");

		expect(requestedPath).toBe(`${DEBTS_ENDPOINT}/debt_1/payments`);
		expect(result).toEqual(DEBT_PAYMENT_LIST_FIXTURE);
	});

	test("deja pasar el 404 DEBT_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/missing/payments`), () =>
				HttpResponse.json(errorBody("DEBT_NOT_FOUND"), { status: 404 }),
			),
		);

		await expectAxiosStatus(listDebtPayments("missing"), 404);
	});
});

describe("registerDebtPayment", () => {
	test(`hace POST ${DEBTS_ENDPOINT}/{id}/payments y devuelve el pago (201)`, async () => {
		const payload: RegisterDebtPaymentPayload = {
			sourceAccountId: "acc_1",
			principalAmount: 200000,
			interestAmount: 40000,
			insuranceAmount: 10000,
			feesAmount: 0,
			occurredAt: "2026-03-01T00:00:00.000Z",
		};
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.post(
				apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`),
				async ({ request }) => {
					method = request.method;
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

		const result = await registerDebtPayment("debt_1", payload);

		expect(method).toBe("POST");
		expect(body).toEqual(payload);
		expect(result).toEqual(DEBT_PAYMENT_FIXTURE);
	});

	test("deja pasar el 409 DEBT_PAYMENT_EXCEEDS_PRINCIPAL", async () => {
		server.use(
			http.post(apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`), () =>
				HttpResponse.json(errorBody("DEBT_PAYMENT_EXCEEDS_PRINCIPAL"), {
					status: 409,
				}),
			),
		);

		await expectAxiosStatus(
			registerDebtPayment("debt_1", {
				sourceAccountId: "acc_1",
				principalAmount: 999999999,
				occurredAt: "2026-03-01T00:00:00.000Z",
			}),
			409,
		);
	});
});

describe("getDebtAmortization", () => {
	test(`hace GET ${DEBTS_ENDPOINT}/{id}/amortization`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(
				apiUrl(`${DEBTS_ENDPOINT}/debt_1/amortization`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return success(AMORTIZATION_FIXTURE);
				},
			),
		);

		const result = await getDebtAmortization("debt_1");

		expect(requestedPath).toBe(`${DEBTS_ENDPOINT}/debt_1/amortization`);
		expect(result).toEqual(AMORTIZATION_FIXTURE);
	});

	test("deja pasar el 404 DEBT_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/missing/amortization`), () =>
				HttpResponse.json(errorBody("DEBT_NOT_FOUND"), { status: 404 }),
			),
		);

		await expectAxiosStatus(getDebtAmortization("missing"), 404);
	});
});

describe("simulateExtraPayments", () => {
	test(`hace POST ${DEBTS_ENDPOINT}/{id}/simulate y devuelve la simulación`, async () => {
		const payload: SimulateExtraPaymentsPayload = {
			strategy: "REDUCE_TERM",
			oneTimeExtraAmount: 0,
			recurringExtraAmount: 150000,
			applyAtInstallment: 3,
		};
		let body: unknown;

		server.use(
			http.post(
				apiUrl(`${DEBTS_ENDPOINT}/debt_1/simulate`),
				async ({ request }) => {
					body = await request.json();
					return success(SIMULATION_FIXTURE);
				},
			),
		);

		const result = await simulateExtraPayments("debt_1", payload);

		expect(body).toEqual(payload);
		expect(result).toEqual(SIMULATION_FIXTURE);
	});

	test("deja pasar el 400 DEBT_INVALID_CONFIG", async () => {
		server.use(
			http.post(apiUrl(`${DEBTS_ENDPOINT}/debt_1/simulate`), () =>
				HttpResponse.json(errorBody("DEBT_INVALID_CONFIG"), { status: 400 }),
			),
		);

		await expectAxiosStatus(
			simulateExtraPayments("debt_1", {
				oneTimeExtraAmount: 0,
				recurringExtraAmount: 0,
			}),
			400,
		);
	});
});
