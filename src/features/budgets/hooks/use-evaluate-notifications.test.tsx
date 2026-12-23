// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { act, waitFor } from "@testing-library/react";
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

import { NOTIFICATIONS_ENDPOINT } from "../services/notification-service";
import { NOTIFICATION_EVALUATE_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useEvaluateNotifications } from "./use-evaluate-notifications";
import { NOTIFICATIONS_QUERY_KEY } from "./use-notifications";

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

describe("useEvaluateNotifications", () => {
	test("evalúa alertas e invalida notificaciones", async () => {
		let requestedPath: string | undefined;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useEvaluateNotifications(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${NOTIFICATIONS_ENDPOINT}/evaluate`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return HttpResponse.json({
					status: "success",
					data: NOTIFICATION_EVALUATE_FIXTURE,
					message: "Alertas evaluadas correctamente",
				});
			}),
		);

		act(() => {
			result.current.mutate();
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/evaluate`);
		expect(result.current.data).toEqual(NOTIFICATION_EVALUATE_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: NOTIFICATIONS_QUERY_KEY,
		});
	});

	test("normaliza el error 403 y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useEvaluateNotifications(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(`${NOTIFICATIONS_ENDPOINT}/evaluate`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		act(() => {
			result.current.mutate();
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No tienes permiso para hacer esto en este espacio.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
