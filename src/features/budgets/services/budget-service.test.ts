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
	BUDGET_FIXTURE,
	BUDGET_LIST_FIXTURE,
	BUDGET_PROGRESS_FIXTURE,
	BUDGET_PROGRESS_LIST_FIXTURE,
	CLOSED_BUDGET_PERIOD_FIXTURE,
} from "../utils/test-fixtures";
import type { CreateBudgetPayload, UpdateBudgetPayload } from "../utils/types";
import {
	BUDGETS_ENDPOINT,
	closeBudgetPeriod,
	closeExpiredBudgetPeriods,
	createBudget,
	getBudget,
	getBudgetProgress,
	getBudgetsProgress,
	listBudgets,
	updateBudget,
} from "./budget-service";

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

describe("listBudgets", () => {
	test(`hace GET ${BUDGETS_ENDPOINT} con filtros y devuelve items`, async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(BUDGETS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(BUDGET_LIST_FIXTURE);
			}),
		);

		const result = await listBudgets({
			status: "ACTIVE",
			categoryId: "cat_1",
		});

		expect(requestedUrl?.pathname).toBe(BUDGETS_ENDPOINT);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
		expect(requestedUrl?.searchParams.get("categoryId")).toBe("cat_1");
		expect(result).toEqual(BUDGET_LIST_FIXTURE);
	});

	test("sin parámetros no agrega filtros", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(BUDGETS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success({ items: [] });
			}),
		);

		const result = await listBudgets();

		expect(requestedUrl?.search).toBe("");
		expect(result).toEqual({ items: [] });
	});

	test("deja pasar el error de axios de un 401", async () => {
		server.use(
			http.get(apiUrl(BUDGETS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const error = await listBudgets().catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(401);
	});
});

describe("createBudget", () => {
	test(`hace POST ${BUDGETS_ENDPOINT} con el cuerpo y devuelve el presupuesto (201)`, async () => {
		const payload: CreateBudgetPayload = {
			categoryId: "cat_1",
			name: "Alimentación",
			periodType: "MONTHLY",
			startDate: "2026-11-01T00:00:00.000Z",
			endDate: "2026-11-30T00:00:00.000Z",
			limitAmount: 1500000,
			rolloverEnabled: false,
			allowNegativeRollover: false,
			alertThresholds: [70, 90, 100],
		};
		let body: unknown;

		server.use(
			http.post(apiUrl(BUDGETS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: BUDGET_FIXTURE,
						message: "Presupuesto creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const result = await createBudget(payload);

		expect(body).toEqual(payload);
		expect(result).toEqual(BUDGET_FIXTURE);
	});

	test("deja pasar el 409 BUDGET_OVERLAP", async () => {
		server.use(
			http.post(apiUrl(BUDGETS_ENDPOINT), () =>
				HttpResponse.json(errorBody("BUDGET_OVERLAP"), { status: 409 }),
			),
		);

		const error = await createBudget({
			categoryId: "cat_1",
			name: "Alimentación",
			periodType: "MONTHLY",
			startDate: "2026-11-01T00:00:00.000Z",
			endDate: "2026-11-30T00:00:00.000Z",
			limitAmount: 1500000,
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("getBudget", () => {
	test(`hace GET ${BUDGETS_ENDPOINT}/{id}`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/bud_1`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(BUDGET_FIXTURE);
			}),
		);

		const result = await getBudget("bud_1");

		expect(requestedPath).toBe(`${BUDGETS_ENDPOINT}/bud_1`);
		expect(result).toEqual(BUDGET_FIXTURE);
	});

	test("deja pasar el 404 BUDGET_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/missing`), () =>
				HttpResponse.json(errorBody("BUDGET_NOT_FOUND"), { status: 404 }),
			),
		);

		const error = await getBudget("missing").catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(404);
	});
});

describe("updateBudget", () => {
	test(`hace PATCH ${BUDGETS_ENDPOINT}/{id} parcial`, async () => {
		const updated = { ...BUDGET_FIXTURE, limitAmount: 2000000 };
		const payload: UpdateBudgetPayload = { limitAmount: 2000000 };
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.patch(apiUrl(`${BUDGETS_ENDPOINT}/bud_1`), async ({ request }) => {
				method = request.method;
				body = await request.json();
				return success(updated);
			}),
		);

		const result = await updateBudget("bud_1", payload);

		expect(method).toBe("PATCH");
		expect(body).toEqual(payload);
		expect(result).toEqual(updated);
	});

	test("deja pasar el 409 BUDGET_ALREADY_CONSUMED", async () => {
		server.use(
			http.patch(apiUrl(`${BUDGETS_ENDPOINT}/bud_1`), () =>
				HttpResponse.json(errorBody("BUDGET_ALREADY_CONSUMED"), {
					status: 409,
				}),
			),
		);

		const error = await updateBudget("bud_1", { limitAmount: 1 }).catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("getBudgetsProgress", () => {
	test(`hace GET ${BUDGETS_ENDPOINT}/progress con filtros`, async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/progress`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(BUDGET_PROGRESS_LIST_FIXTURE);
			}),
		);

		const result = await getBudgetsProgress({
			status: "ACTIVE",
			categoryId: "cat_1",
			from: "2026-11-01T00:00:00.000Z",
			to: "2026-11-30T23:59:59.999Z",
		});

		expect(requestedUrl?.pathname).toBe(`${BUDGETS_ENDPOINT}/progress`);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
		expect(requestedUrl?.searchParams.get("categoryId")).toBe("cat_1");
		expect(requestedUrl?.searchParams.get("from")).toBe(
			"2026-11-01T00:00:00.000Z",
		);
		expect(requestedUrl?.searchParams.get("to")).toBe(
			"2026-11-30T23:59:59.999Z",
		);
		expect(result).toEqual(BUDGET_PROGRESS_LIST_FIXTURE);
	});

	test("deja pasar el error de axios de un 500", async () => {
		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/progress`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Error interno" },
					{ status: 500 },
				),
			),
		);

		const error = await getBudgetsProgress().catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(500);
	});
});

describe("getBudgetProgress", () => {
	test(`hace GET ${BUDGETS_ENDPOINT}/{id}/progress`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/bud_1/progress`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(BUDGET_PROGRESS_FIXTURE);
			}),
		);

		const result = await getBudgetProgress("bud_1");

		expect(requestedPath).toBe(`${BUDGETS_ENDPOINT}/bud_1/progress`);
		expect(result).toEqual(BUDGET_PROGRESS_FIXTURE);
	});

	test("deja pasar el 404 BUDGET_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/missing/progress`), () =>
				HttpResponse.json(errorBody("BUDGET_NOT_FOUND"), { status: 404 }),
			),
		);

		const error = await getBudgetProgress("missing").catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(404);
	});
});

describe("closeBudgetPeriod", () => {
	test(`hace POST ${BUDGETS_ENDPOINT}/{id}/close-period sin cuerpo`, async () => {
		let requestedPath: string | undefined;
		let bodyText: string | undefined;
		let method: string | undefined;

		server.use(
			http.post(
				apiUrl(`${BUDGETS_ENDPOINT}/bud_1/close-period`),
				async ({ request }) => {
					method = request.method;
					requestedPath = new URL(request.url).pathname;
					bodyText = await request.text();
					return success(CLOSED_BUDGET_PERIOD_FIXTURE);
				},
			),
		);

		const result = await closeBudgetPeriod("bud_1");

		expect(method).toBe("POST");
		expect(requestedPath).toBe(`${BUDGETS_ENDPOINT}/bud_1/close-period`);
		expect(bodyText).toBe("");
		expect(result).toEqual(CLOSED_BUDGET_PERIOD_FIXTURE);
	});

	test("deja pasar el 409 BUDGET_PERIOD_NOT_ENDED", async () => {
		server.use(
			http.post(apiUrl(`${BUDGETS_ENDPOINT}/bud_1/close-period`), () =>
				HttpResponse.json(errorBody("BUDGET_PERIOD_NOT_ENDED"), {
					status: 409,
				}),
			),
		);

		const error = await closeBudgetPeriod("bud_1").catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("closeExpiredBudgetPeriods", () => {
	test(`hace POST ${BUDGETS_ENDPOINT}/close-expired-periods sin cuerpo`, async () => {
		const data = { closed: [CLOSED_BUDGET_PERIOD_FIXTURE] };
		let requestedPath: string | undefined;
		let method: string | undefined;

		server.use(
			http.post(
				apiUrl(`${BUDGETS_ENDPOINT}/close-expired-periods`),
				({ request }) => {
					method = request.method;
					requestedPath = new URL(request.url).pathname;
					return success(data);
				},
			),
		);

		const result = await closeExpiredBudgetPeriods();

		expect(method).toBe("POST");
		expect(requestedPath).toBe(`${BUDGETS_ENDPOINT}/close-expired-periods`);
		expect(result).toEqual(data);
	});

	test("deja pasar el error de axios de un 403", async () => {
		server.use(
			http.post(apiUrl(`${BUDGETS_ENDPOINT}/close-expired-periods`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		const error = await closeExpiredBudgetPeriods().catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(403);
	});
});
