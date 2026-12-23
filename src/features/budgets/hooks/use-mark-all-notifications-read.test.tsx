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
import { renderHookWithQueryClient } from "./test-harness";
import { useMarkAllNotificationsRead } from "./use-mark-all-notifications-read";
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

describe("useMarkAllNotificationsRead", () => {
	test("marca las notificaciones con filtro e invalida notificaciones", async () => {
		let requestedPath: string | undefined;
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useMarkAllNotificationsRead(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`),
				async ({ request }) => {
					requestedPath = new URL(request.url).pathname;
					body = await request.json();
					return HttpResponse.json({
						status: "success",
						data: { markedCount: 2 },
						message: "Notificaciones marcadas como leídas",
					});
				},
			),
		);

		act(() => {
			result.current.mutate({ severity: "WARNING" });
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/read-all`);
		expect(body).toEqual({ severity: "WARNING" });
		expect(result.current.data).toEqual({ markedCount: 2 });
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: NOTIFICATIONS_QUERY_KEY,
		});
	});

	test("normaliza el error 403 y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useMarkAllNotificationsRead(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		act(() => {
			result.current.mutate(undefined);
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No tienes permiso para hacer esto en este espacio.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
