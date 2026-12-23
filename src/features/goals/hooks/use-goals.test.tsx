// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { waitFor } from "@testing-library/react";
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

import { GOALS_ENDPOINT } from "../services/goal-service";
import { GOAL_LIST_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import {
	GOALS_QUERY_KEY,
	goalContributionsQueryKey,
	goalDetailQueryKey,
	goalsListQueryKey,
	useGoals,
} from "./use-goals";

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

describe("query keys de metas", () => {
	test("deriva listado, detalle y aportes del prefijo propio", () => {
		expect(GOALS_QUERY_KEY).toEqual(["goals"]);
		expect(goalsListQueryKey({ status: "ACTIVE" })).toEqual([
			"goals",
			"list",
			{ status: "ACTIVE" },
		]);
		expect(goalDetailQueryKey("goal_1")).toEqual(["goals", "detail", "goal_1"]);
		expect(goalContributionsQueryKey("goal_1")).toEqual([
			"goals",
			"contributions",
			"goal_1",
		]);
	});
});

describe("useGoals", () => {
	test("carga el listado con sus parámetros y expone items", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(GOALS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: GOAL_LIST_FIXTURE,
					message: "Metas obtenidas correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useGoals({ status: "ACTIVE" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(GOAL_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("status")).toBe("ACTIVE");
	});

	test("normaliza el error 401 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(GOALS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useGoals());

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
	});
});
