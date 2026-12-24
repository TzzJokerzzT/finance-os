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

import { NOTIFICATIONS_ENDPOINT } from "../services/notification-service";
import {
	NOTIFICATION_LIST_FIXTURE,
	NOTIFICATION_UNREAD_COUNT_FIXTURE,
} from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import {
	NOTIFICATIONS_QUERY_KEY,
	notificationsListQueryKey,
	notificationsUnreadCountQueryKey,
	useNotifications,
	useUnreadNotificationCount,
} from "./use-notifications";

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

describe("query keys de notificaciones", () => {
	test("deriva listado y conteo del prefijo propio", () => {
		expect(NOTIFICATIONS_QUERY_KEY).toEqual(["notifications"]);
		expect(notificationsListQueryKey({ unreadOnly: true })).toEqual([
			"notifications",
			"list",
			{ unreadOnly: true },
		]);
		expect(notificationsUnreadCountQueryKey()).toEqual([
			"notifications",
			"unread-count",
		]);
	});
});

describe("useNotifications", () => {
	test("carga el listado con sus filtros y expone items, total y no leídas", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: NOTIFICATION_LIST_FIXTURE,
					message: "Notificaciones obtenidas correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useNotifications({
				unreadOnly: true,
				type: "BUDGET_THRESHOLD",
				limit: 20,
				offset: 0,
			}),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(NOTIFICATION_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("unreadOnly")).toBe("true");
		expect(requestedUrl?.searchParams.get("type")).toBe("BUDGET_THRESHOLD");
		expect(requestedUrl?.searchParams.get("limit")).toBe("20");
		expect(requestedUrl?.searchParams.get("offset")).toBe("0");
	});

	test("normaliza el error 401 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useNotifications());

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
	});
});

describe("useUnreadNotificationCount", () => {
	test("carga el conteo de no leídas por severidad y tipo", async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/unread-count`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return HttpResponse.json({
						status: "success",
						data: NOTIFICATION_UNREAD_COUNT_FIXTURE,
						message: "Conteo obtenido correctamente",
					});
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

	test("normaliza el error 429 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(`${NOTIFICATIONS_ENDPOINT}/unread-count`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Muchas solicitudes" },
					{ status: 429 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useUnreadNotificationCount(),
		);

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Demasiadas solicitudes. Espera un momento antes de reintentar.",
		});
	});
});
