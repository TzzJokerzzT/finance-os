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
import { NOTIFICATION_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useMarkNotificationRead } from "./use-mark-notification-read";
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

describe("useMarkNotificationRead", () => {
	test("marca una notificación como leída e invalida notificaciones", async () => {
		const read = {
			...NOTIFICATION_FIXTURE,
			readAt: "2026-11-15T11:00:00.000Z",
		};
		let requestedPath: string | undefined;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useMarkNotificationRead(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/notif_1/read`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return HttpResponse.json({
						status: "success",
						data: read,
						message: "Notificación marcada como leída",
					});
				},
			),
		);

		act(() => {
			result.current.mutate("notif_1");
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/notif_1/read`);
		expect(result.current.data).toEqual(read);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: NOTIFICATIONS_QUERY_KEY,
		});
	});

	test("normaliza NOTIFICATION_NOT_FOUND y no invalida la caché", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useMarkNotificationRead(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${NOTIFICATIONS_ENDPOINT}/missing/read`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "NOTIFICATION_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);

		act(() => {
			result.current.mutate("missing");
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "No encontramos la notificación solicitada.",
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
