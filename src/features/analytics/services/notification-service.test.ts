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
	NOTIFICATION_FIXTURE,
	NOTIFICATION_LIST_FIXTURE,
	NOTIFICATION_UNREAD_COUNT_FIXTURE,
} from "../utils/test-fixtures";
import {
	getUnreadNotificationCount,
	listNotifications,
	markAllNotificationsRead,
	markNotificationRead,
	NOTIFICATIONS_ENDPOINT,
} from "./notification-service";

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

describe("notification-service (S5)", () => {
	test("listNotifications hace GET /notifications con filtros y paginación", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(NOTIFICATION_LIST_FIXTURE);
			}),
		);

		const result = await listNotifications({
			unreadOnly: true,
			severity: "WARNING",
			type: "UNUSUAL_SPENDING",
			includeResolved: false,
			limit: 10,
			offset: 5,
		});

		expect(requestedUrl?.pathname).toBe(NOTIFICATIONS_ENDPOINT);
		expect(requestedUrl?.searchParams.get("unreadOnly")).toBe("true");
		expect(requestedUrl?.searchParams.get("severity")).toBe("WARNING");
		expect(requestedUrl?.searchParams.get("type")).toBe("UNUSUAL_SPENDING");
		expect(requestedUrl?.searchParams.get("includeResolved")).toBe("false");
		expect(requestedUrl?.searchParams.get("limit")).toBe("10");
		expect(requestedUrl?.searchParams.get("offset")).toBe("5");
		expect(result).toEqual(NOTIFICATION_LIST_FIXTURE);
	});

	test("getUnreadNotificationCount hace GET /notifications/unread-count", async () => {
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

		const result = await getUnreadNotificationCount();

		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/unread-count`);
		expect(result).toEqual(NOTIFICATION_UNREAD_COUNT_FIXTURE);
	});

	test("markNotificationRead hace PATCH /notifications/:id/read", async () => {
		const read = {
			...NOTIFICATION_FIXTURE,
			readAt: "2026-11-15T11:00:00.000Z",
		};
		let requestedPath: string | undefined;
		let method: string | undefined;
		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/${NOTIFICATION_FIXTURE.id}/read`),
				({ request }) => {
					method = request.method;
					requestedPath = new URL(request.url).pathname;
					return success(read);
				},
			),
		);

		const result = await markNotificationRead(NOTIFICATION_FIXTURE.id);

		expect(method).toBe("PATCH");
		expect(requestedPath).toBe(
			`${NOTIFICATIONS_ENDPOINT}/${NOTIFICATION_FIXTURE.id}/read`,
		);
		expect(result).toEqual(read);
	});

	test("markAllNotificationsRead hace PATCH /notifications/read-all con filtro opcional", async () => {
		let requestedPath: string | undefined;
		let method: string | undefined;
		let body: unknown;
		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`),
				async ({ request }) => {
					method = request.method;
					requestedPath = new URL(request.url).pathname;
					body = await request.json();
					return success({ markedCount: 2 });
				},
			),
		);

		const result = await markAllNotificationsRead({ severity: "CRITICAL" });

		expect(method).toBe("PATCH");
		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/read-all`);
		expect(body).toEqual({ severity: "CRITICAL" });
		expect(result).toEqual({ markedCount: 2 });
	});

	test("deja pasar el error de axios de un 404", async () => {
		server.use(
			http.patch(apiUrl(`${NOTIFICATIONS_ENDPOINT}/missing/read`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No existe" },
					{ status: 404 },
				),
			),
		);

		const error = await markNotificationRead("missing").catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(404);
	});
});
