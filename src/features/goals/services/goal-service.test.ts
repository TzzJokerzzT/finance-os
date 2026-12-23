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
	GOAL_CONTRIBUTION_FIXTURE,
	GOAL_CONTRIBUTION_LIST_FIXTURE,
	GOAL_FIXTURE,
	GOAL_LIST_FIXTURE,
	GOAL_WITHDRAWAL_FIXTURE,
} from "../utils/test-fixtures";
import type {
	CreateGoalContributionPayload,
	CreateGoalWithdrawalPayload,
	CreateSavingsGoalPayload,
	UpdateSavingsGoalPayload,
} from "../utils/types";
import {
	createGoal,
	createGoalContribution,
	createGoalWithdrawal,
	GOALS_ENDPOINT,
	getGoal,
	listGoalContributions,
	listGoals,
	updateGoal,
} from "./goal-service";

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

describe("listGoals", () => {
	test(`hace GET ${GOALS_ENDPOINT} con filtro de estado y devuelve items`, async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(GOALS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(GOAL_LIST_FIXTURE);
			}),
		);

		const result = await listGoals({ status: "ACTIVE" });

		expect(requestedUrl?.pathname).toBe(GOALS_ENDPOINT);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
		expect(result).toEqual(GOAL_LIST_FIXTURE);
	});

	test("sin parámetros no agrega filtros", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(GOALS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success({ items: [] });
			}),
		);

		const result = await listGoals();

		expect(requestedUrl?.search).toBe("");
		expect(result).toEqual({ items: [] });
	});

	test("deja pasar el error de axios de un 401", async () => {
		server.use(
			http.get(apiUrl(GOALS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		await expectAxiosStatus(listGoals(), 401);
	});
});

describe("getGoal", () => {
	test(`hace GET ${GOALS_ENDPOINT}/{id}`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${GOALS_ENDPOINT}/goal_1`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(GOAL_FIXTURE);
			}),
		);

		const result = await getGoal("goal_1");

		expect(requestedPath).toBe(`${GOALS_ENDPOINT}/goal_1`);
		expect(result).toEqual(GOAL_FIXTURE);
	});

	test("deja pasar el 404 SAVINGS_GOAL_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${GOALS_ENDPOINT}/missing`), () =>
				HttpResponse.json(errorBody("SAVINGS_GOAL_NOT_FOUND"), {
					status: 404,
				}),
			),
		);

		await expectAxiosStatus(getGoal("missing"), 404);
	});
});

describe("createGoal", () => {
	test(`hace POST ${GOALS_ENDPOINT} con el cuerpo y devuelve la meta (201)`, async () => {
		const payload: CreateSavingsGoalPayload = {
			accountId: "acc_1",
			name: "Viaje a Japón",
			description: "Ahorro para el viaje",
			targetAmount: 5000000,
			targetDate: "2027-07-01T00:00:00.000Z",
			priority: "HIGH",
		};
		let body: unknown;

		server.use(
			http.post(apiUrl(GOALS_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: GOAL_FIXTURE,
						message: "Meta creada correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const result = await createGoal(payload);

		expect(body).toEqual(payload);
		expect(result).toEqual(GOAL_FIXTURE);
	});

	test("deja pasar el 400 SAVINGS_GOAL_INVALID_CONFIG", async () => {
		server.use(
			http.post(apiUrl(GOALS_ENDPOINT), () =>
				HttpResponse.json(errorBody("SAVINGS_GOAL_INVALID_CONFIG"), {
					status: 400,
				}),
			),
		);

		await expectAxiosStatus(
			createGoal({
				accountId: "acc_1",
				name: "Viaje a Japón",
				targetAmount: 5000000,
			}),
			400,
		);
	});

	test("deja pasar el 409 ACCOUNT_INACTIVE", async () => {
		server.use(
			http.post(apiUrl(GOALS_ENDPOINT), () =>
				HttpResponse.json(errorBody("ACCOUNT_INACTIVE"), { status: 409 }),
			),
		);

		await expectAxiosStatus(
			createGoal({
				accountId: "acc_1",
				name: "Viaje a Japón",
				targetAmount: 5000000,
			}),
			409,
		);
	});
});

describe("updateGoal", () => {
	test(`hace PATCH ${GOALS_ENDPOINT}/{id} parcial`, async () => {
		const updated = { ...GOAL_FIXTURE, name: "Viaje a Europa" };
		const payload: UpdateSavingsGoalPayload = { name: "Viaje a Europa" };
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.patch(apiUrl(`${GOALS_ENDPOINT}/goal_1`), async ({ request }) => {
				method = request.method;
				body = await request.json();
				return success(updated);
			}),
		);

		const result = await updateGoal("goal_1", payload);

		expect(method).toBe("PATCH");
		expect(body).toEqual(payload);
		expect(result).toEqual(updated);
	});

	test("deja pasar el 404 SAVINGS_GOAL_NOT_FOUND", async () => {
		server.use(
			http.patch(apiUrl(`${GOALS_ENDPOINT}/missing`), () =>
				HttpResponse.json(errorBody("SAVINGS_GOAL_NOT_FOUND"), {
					status: 404,
				}),
			),
		);

		await expectAxiosStatus(
			updateGoal("missing", { status: "CANCELLED" }),
			404,
		);
	});
});

describe("listGoalContributions", () => {
	test(`hace GET ${GOALS_ENDPOINT}/{id}/contributions`, async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(
				apiUrl(`${GOALS_ENDPOINT}/goal_1/contributions`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return success(GOAL_CONTRIBUTION_LIST_FIXTURE);
				},
			),
		);

		const result = await listGoalContributions("goal_1");

		expect(requestedPath).toBe(`${GOALS_ENDPOINT}/goal_1/contributions`);
		expect(result).toEqual(GOAL_CONTRIBUTION_LIST_FIXTURE);
	});

	test("deja pasar el 404 SAVINGS_GOAL_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(`${GOALS_ENDPOINT}/missing/contributions`), () =>
				HttpResponse.json(errorBody("SAVINGS_GOAL_NOT_FOUND"), {
					status: 404,
				}),
			),
		);

		await expectAxiosStatus(listGoalContributions("missing"), 404);
	});
});

describe("createGoalContribution", () => {
	test(`hace POST ${GOALS_ENDPOINT}/{id}/contributions y devuelve el aporte (201)`, async () => {
		const payload: CreateGoalContributionPayload = {
			amount: 500000,
			occurredAt: "2026-03-01T00:00:00.000Z",
			sourceAccountId: "acc_1",
			notes: "Aporte marzo",
		};
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.post(
				apiUrl(`${GOALS_ENDPOINT}/goal_1/contributions`),
				async ({ request }) => {
					method = request.method;
					body = await request.json();
					return HttpResponse.json(
						{
							status: "success",
							data: GOAL_CONTRIBUTION_FIXTURE,
							message: "Aporte registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		const result = await createGoalContribution("goal_1", payload);

		expect(method).toBe("POST");
		expect(body).toEqual(payload);
		expect(result).toEqual(GOAL_CONTRIBUTION_FIXTURE);
	});

	test("deja pasar el 409 GOAL_ALLOCATION_EXCEEDS_AVAILABLE", async () => {
		server.use(
			http.post(apiUrl(`${GOALS_ENDPOINT}/goal_1/contributions`), () =>
				HttpResponse.json(errorBody("GOAL_ALLOCATION_EXCEEDS_AVAILABLE"), {
					status: 409,
				}),
			),
		);

		await expectAxiosStatus(
			createGoalContribution("goal_1", {
				amount: 999999999,
				occurredAt: "2026-03-01T00:00:00.000Z",
				sourceAccountId: "acc_1",
			}),
			409,
		);
	});
});

describe("createGoalWithdrawal", () => {
	test(`hace POST ${GOALS_ENDPOINT}/{id}/withdrawals y devuelve el retiro (201)`, async () => {
		const payload: CreateGoalWithdrawalPayload = {
			amount: 200000,
			occurredAt: "2026-04-01T00:00:00.000Z",
			destinationAccountId: "acc_2",
			notes: "Retiro parcial",
		};
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.post(
				apiUrl(`${GOALS_ENDPOINT}/goal_1/withdrawals`),
				async ({ request }) => {
					method = request.method;
					body = await request.json();
					return HttpResponse.json(
						{
							status: "success",
							data: GOAL_WITHDRAWAL_FIXTURE,
							message: "Retiro registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		const result = await createGoalWithdrawal("goal_1", payload);

		expect(method).toBe("POST");
		expect(body).toEqual(payload);
		expect(result).toEqual(GOAL_WITHDRAWAL_FIXTURE);
	});

	test("deja pasar el 409 GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED", async () => {
		server.use(
			http.post(apiUrl(`${GOALS_ENDPOINT}/goal_1/withdrawals`), () =>
				HttpResponse.json(errorBody("GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED"), {
					status: 409,
				}),
			),
		);

		await expectAxiosStatus(
			createGoalWithdrawal("goal_1", {
				amount: 999999999,
				occurredAt: "2026-04-01T00:00:00.000Z",
			}),
			409,
		);
	});

	test("deja pasar el 400 SAVINGS_GOAL_INVALID_CONFIG", async () => {
		server.use(
			http.post(apiUrl(`${GOALS_ENDPOINT}/goal_1/withdrawals`), () =>
				HttpResponse.json(errorBody("SAVINGS_GOAL_INVALID_CONFIG"), {
					status: 400,
				}),
			),
		);

		await expectAxiosStatus(
			createGoalWithdrawal("goal_1", {
				amount: 200000,
				occurredAt: "2026-04-01T00:00:00.000Z",
			}),
			400,
		);
	});
});
