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
import { GOAL_CONTRIBUTION_LIST_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useGoalContributions } from "./use-goal-contributions";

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

describe("useGoalContributions", () => {
	test("carga el historial de aportes de la meta", async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(
				apiUrl(`${GOALS_ENDPOINT}/goal_1/contributions`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return HttpResponse.json({
						status: "success",
						data: GOAL_CONTRIBUTION_LIST_FIXTURE,
						message: "Aportes obtenidos correctamente",
					});
				},
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useGoalContributions("goal_1"),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(GOAL_CONTRIBUTION_LIST_FIXTURE);
		expect(requestedPath).toBe(`${GOALS_ENDPOINT}/goal_1/contributions`);
	});

	test("normaliza SAVINGS_GOAL_NOT_FOUND a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(`${GOALS_ENDPOINT}/missing/contributions`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "SAVINGS_GOAL_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useGoalContributions("missing"),
		);

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No encontramos la meta de ahorro solicitada.",
		});
	});

	test("sin id no dispara la petición", () => {
		const { result } = renderHookWithQueryClient(() =>
			useGoalContributions(null),
		);

		expect(result.current.fetchStatus).toBe("idle");
		expect(result.current.isPending).toBe(true);
	});
});
