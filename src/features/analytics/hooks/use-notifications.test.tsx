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
import {
	NOTIFICATION_FIXTURE,
	NOTIFICATION_LIST_FIXTURE,
	NOTIFICATION_UNREAD_COUNT_FIXTURE,
} from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { ANALYTICS_QUERY_KEY } from "./use-analytics";
import {
	NOTIFICATIONS_QUERY_KEY,
	useMarkAllNotificationsRead,
	useMarkNotificationRead,
	useNotifications,
	useUnreadNotificationCount,
} from "./use-notifications";

function success<T>(data: T) {
	return HttpResponse.json({
		status: "success",
		data,
		message: "Operación exitosa",
	});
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

describe("hooks de notificaciones (S5, S6)", () => {
	test("el prefijo de caché es notifications", () => {
		expect(NOTIFICATIONS_QUERY_KEY).toEqual(["notifications"]);
	});

	test("useNotifications solicita el listado con filtros y mapea 401", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(NOTIFICATION_LIST_FIXTURE);
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useNotifications({ limit: 5, unreadOnly: true }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(NOTIFICATION_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("limit")).toBe("5");
		expect(requestedUrl?.searchParams.get("unreadOnly")).toBe("true");
	});

	test("useUnreadNotificationCount consulta el conteo", async () => {
		let requestedPath: string | undefined;
		server.use(
			http.get(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/unread-count`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return success(NOTIFICATION_UNREAD_COUNT_FIXTURE);
				},
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useUnreadNotificationCount(),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(NOTIFICATION_UNREAD_COUNT_FIXTURE);
		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/unread-count`);
	});

	test("useMarkNotificationRead hace PATCH e invalida notificaciones y analítica", async () => {
		const read = {
			...NOTIFICATION_FIXTURE,
			readAt: "2026-11-15T11:00:00.000Z",
		};
		let requestedPath: string | undefined;
		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/${NOTIFICATION_FIXTURE.id}/read`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return success(read);
				},
			),
		);

		const { result, queryClient } = renderHookWithQueryClient(() =>
			useMarkNotificationRead(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate(NOTIFICATION_FIXTURE.id);
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(requestedPath).toBe(
			`${NOTIFICATIONS_ENDPOINT}/${NOTIFICATION_FIXTURE.id}/read`,
		);
		expect(result.current.data).toEqual(read);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: NOTIFICATIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ANALYTICS_QUERY_KEY,
		});
	});

	test("useMarkNotificationRead normaliza NOTIFICATION_NOT_FOUND sin invalidar", async () => {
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

		const { result, queryClient } = renderHookWithQueryClient(() =>
			useMarkNotificationRead(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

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

	test("useMarkAllNotificationsRead hace PATCH /read-all e invalida cachés", async () => {
		let requestedPath: string | undefined;
		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return success({ markedCount: 2 });
				},
			),
		);

		const { result, queryClient } = renderHookWithQueryClient(() =>
			useMarkAllNotificationsRead(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate(undefined);
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/read-all`);
		expect(result.current.data).toEqual({ markedCount: 2 });
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: NOTIFICATIONS_QUERY_KEY,
		});
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ANALYTICS_QUERY_KEY,
		});
	});
});
