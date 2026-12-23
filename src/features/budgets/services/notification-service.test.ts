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
	NOTIFICATION_EVALUATE_FIXTURE,
	NOTIFICATION_FIXTURE,
	NOTIFICATION_LIST_FIXTURE,
	NOTIFICATION_UNREAD_COUNT_FIXTURE,
} from "../utils/test-fixtures";
import {
	evaluateNotifications,
	getUnreadNotificationCount,
	listNotifications,
	markAllNotificationsRead,
	markNotificationRead,
	NOTIFICATIONS_ENDPOINT,
} from "./notification-service";

function success<T>(data: T, message = "Operación exitosa") {
	return HttpResponse.json({ status: "success", data, message });
}

function errorBody(code: string) {
	return {
		status: "error",
		data: null,
		message: "",
		errors: { code, fields: null },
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

describe("listNotifications", () => {
	test(`hace GET ${NOTIFICATIONS_ENDPOINT} con filtros y paginación`, async () => {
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
			type: "BUDGET_THRESHOLD",
			includeResolved: false,
			limit: 20,
			offset: 10,
		});

		expect(requestedUrl?.pathname).toBe(NOTIFICATIONS_ENDPOINT);
		expect(requestedUrl?.searchParams.get("unreadOnly")).toBe("true");
		expect(requestedUrl?.searchParams.get("severity")).toBe("WARNING");
		expect(requestedUrl?.searchParams.get("type")).toBe("BUDGET_THRESHOLD");
		expect(requestedUrl?.searchParams.get("includeResolved")).toBe("false");
		expect(requestedUrl?.searchParams.get("limit")).toBe("20");
		expect(requestedUrl?.searchParams.get("offset")).toBe("10");
		expect(result).toEqual(NOTIFICATION_LIST_FIXTURE);
	});

	test("deja pasar el error de axios de un 401", async () => {
		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const error = await listNotifications().catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(401);
	});
});

describe("getUnreadNotificationCount", () => {
	test(`hace GET ${NOTIFICATIONS_ENDPOINT}/unread-count`, async () => {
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

	test("deja pasar el error de axios de un 500", async () => {
		server.use(
			http.get(apiUrl(`${NOTIFICATIONS_ENDPOINT}/unread-count`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Error interno" },
					{ status: 500 },
				),
			),
		);

		const error = await getUnreadNotificationCount().catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(500);
	});
});

describe("evaluateNotifications", () => {
	test(`hace POST ${NOTIFICATIONS_ENDPOINT}/evaluate`, async () => {
		let requestedPath: string | undefined;
		let method: string | undefined;

		server.use(
			http.post(apiUrl(`${NOTIFICATIONS_ENDPOINT}/evaluate`), ({ request }) => {
				method = request.method;
				requestedPath = new URL(request.url).pathname;
				return success(NOTIFICATION_EVALUATE_FIXTURE);
			}),
		);

		const result = await evaluateNotifications();

		expect(method).toBe("POST");
		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/evaluate`);
		expect(result).toEqual(NOTIFICATION_EVALUATE_FIXTURE);
	});

	test("deja pasar el error de axios de un 403", async () => {
		server.use(
			http.post(apiUrl(`${NOTIFICATIONS_ENDPOINT}/evaluate`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		const error = await evaluateNotifications().catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(403);
	});
});

describe("markAllNotificationsRead", () => {
	test(`hace PATCH ${NOTIFICATIONS_ENDPOINT}/read-all con filtro opcional`, async () => {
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
					return success({ markedCount: 3 });
				},
			),
		);

		const result = await markAllNotificationsRead({
			type: "BUDGET_THRESHOLD",
			severity: "WARNING",
		});

		expect(method).toBe("PATCH");
		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/read-all`);
		expect(body).toEqual({
			type: "BUDGET_THRESHOLD",
			severity: "WARNING",
		});
		expect(result).toEqual({ markedCount: 3 });
	});

	test("sin filtros envía PATCH sin cuerpo", async () => {
		let bodyText: string | undefined;

		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`),
				async ({ request }) => {
					bodyText = await request.text();
					return success({ markedCount: 5 });
				},
			),
		);

		const result = await markAllNotificationsRead();

		expect(bodyText).toBe("");
		expect(result).toEqual({ markedCount: 5 });
	});

	test("deja pasar el error de axios de un 403", async () => {
		server.use(
			http.patch(apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		const error = await markAllNotificationsRead().catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(403);
	});
});

describe("markNotificationRead", () => {
	test(`hace PATCH ${NOTIFICATIONS_ENDPOINT}/{id}/read`, async () => {
		const read = {
			...NOTIFICATION_FIXTURE,
			readAt: "2026-11-15T11:00:00.000Z",
		};
		let requestedPath: string | undefined;
		let method: string | undefined;

		server.use(
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/notif_1/read`),
				({ request }) => {
					method = request.method;
					requestedPath = new URL(request.url).pathname;
					return success(read);
				},
			),
		);

		const result = await markNotificationRead("notif_1");

		expect(method).toBe("PATCH");
		expect(requestedPath).toBe(`${NOTIFICATIONS_ENDPOINT}/notif_1/read`);
		expect(result).toEqual(read);
	});

	test("deja pasar el 404 NOTIFICATION_NOT_FOUND", async () => {
		server.use(
			http.patch(apiUrl(`${NOTIFICATIONS_ENDPOINT}/missing/read`), () =>
				HttpResponse.json(errorBody("NOTIFICATION_NOT_FOUND"), {
					status: 404,
				}),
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
