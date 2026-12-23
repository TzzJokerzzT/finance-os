// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

import { toastQueue } from "@/src/components/ui/toast";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { NOTIFICATIONS_ENDPOINT } from "../services/notification-service";
import { NOTIFICATION_FIXTURE } from "../utils/test-fixtures";
import type { NotificationView } from "../utils/types";
import { BudgetAlertsCenter } from "./budget-alerts-center";

function listResponse(items: NotificationView[]) {
	return HttpResponse.json({
		status: "success",
		data: {
			items,
			total: items.length,
			unreadCount: items.filter((item) => item.readAt === null).length,
		},
		message: "Notificaciones obtenidas correctamente",
	});
}

function notification(
	overrides: Partial<NotificationView> & { id: string },
): NotificationView {
	return {
		...NOTIFICATION_FIXTURE,
		...overrides,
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
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("BudgetAlertsCenter", () => {
	test("muestra los tres umbrales con su texto, severidad, fecha y marca de no leída", async () => {
		let requestedUrl: URL | undefined;
		const alerts = [
			notification({
				id: "notif_70",
				severity: "WARNING",
				title: "Alcanzaste el 70 %",
				message: "Vas en camino.",
				metadata: {
					budgetId: "bud_1",
					threshold: 70,
					usagePercent: 72,
				},
			}),
			notification({
				id: "notif_90",
				severity: "WARNING",
				title: "Alcanzaste el 90 %",
				message: "Casi al límite.",
				metadata: {
					budgetId: "bud_1",
					threshold: 90,
					usagePercent: 93,
				},
			}),
			notification({
				id: "notif_100",
				severity: "CRITICAL",
				title: "Alcanzaste el 100 %",
				message: "Presupuesto agotado.",
				metadata: {
					budgetId: "bud_1",
					threshold: 100,
					usagePercent: 101,
				},
			}),
		];

		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return listResponse(alerts);
			}),
		);

		renderWithProviders(<BudgetAlertsCenter />);

		expect(screen.getByText("Cargando alertas…")).toBeVisible();
		expect(await screen.findByText("Alcanzaste el 70 %")).toBeVisible();
		expect(screen.getByText("Umbral alcanzado: 70 %")).toBeVisible();
		expect(screen.getByText("Umbral alcanzado: 90 %")).toBeVisible();
		expect(screen.getByText("Umbral alcanzado: 100 %")).toBeVisible();
		expect(screen.getAllByText("Advertencia")).toHaveLength(2);
		expect(screen.getByText("Crítico")).toBeVisible();
		expect(screen.getAllByText("Sin leer")).toHaveLength(3);
		expect(screen.getAllByText("15 nov 2026")).toHaveLength(3);
		expect(requestedUrl?.searchParams.get("type")).toBe("BUDGET_THRESHOLD");
		expect(requestedUrl?.searchParams.get("limit")).toBe("50");
	});

	test("usa dedupeKey y usagePercent como respaldo del umbral", async () => {
		const alerts = [
			notification({
				id: "notif_dedupe",
				dedupeKey: "budget:bud_1:80",
				metadata: { budgetId: "bud_1", usagePercent: 81 },
			}),
			notification({
				id: "notif_usage",
				dedupeKey: "sin-umbral",
				metadata: { budgetId: "bud_1", usagePercent: 65 },
			}),
		];

		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => listResponse(alerts)),
		);

		renderWithProviders(<BudgetAlertsCenter />);

		expect(await screen.findByText("Umbral alcanzado: 80 %")).toBeVisible();
		expect(screen.getByText("Umbral alcanzado: 65 %")).toBeVisible();
	});

	test("Ver presupuesto llama a onSelectBudget con metadata.budgetId o referenceId", async () => {
		const onSelectBudget = vi.fn();
		const alerts = [
			notification({
				id: "notif_meta",
				referenceId: "ref_ignorada",
				metadata: { budgetId: "bud_meta", threshold: 70 },
			}),
			notification({
				id: "notif_ref",
				referenceId: "bud_ref",
				metadata: null,
				dedupeKey: "budget:bud_ref:90",
				title: "Segunda alerta",
			}),
		];

		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => listResponse(alerts)),
		);

		const user = userEvent.setup();
		renderWithProviders(<BudgetAlertsCenter onSelectBudget={onSelectBudget} />);

		await screen.findByText("Segunda alerta");
		const buttons = screen.getAllByRole("button", {
			name: "Ver presupuesto",
		});
		expect(buttons).toHaveLength(2);

		await user.click(buttons[0]);
		expect(onSelectBudget).toHaveBeenLastCalledWith("bud_meta");

		await user.click(buttons[1]);
		expect(onSelectBudget).toHaveBeenLastCalledWith("bud_ref");
	});

	test("Marcar como leída hace PATCH a /notifications/:id/read y la marca como leída", async () => {
		let items = [
			notification({
				id: "notif_unread",
				readAt: null,
				title: "Alerta sin leer",
			}),
			notification({
				id: "notif_read",
				readAt: "2026-11-15T11:00:00.000Z",
				title: "Ya leída",
			}),
		];
		const patchPaths: string[] = [];

		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => listResponse(items)),
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/:id/read`),
				({ request, params }) => {
					patchPaths.push(new URL(request.url).pathname);
					const id = String(params.id);
					const target = items.find((item) => item.id === id);

					if (!target) {
						return HttpResponse.json(
							{
								status: "error",
								data: null,
								message: "",
								errors: { code: "NOTIFICATION_NOT_FOUND", fields: null },
							},
							{ status: 404 },
						);
					}

					const read = {
						...target,
						readAt: "2026-11-15T12:00:00.000Z",
					};
					items = items.map((item) => (item.id === id ? read : item));

					return HttpResponse.json({
						status: "success",
						data: read,
						message: "Notificación marcada como leída",
					});
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<BudgetAlertsCenter />);

		await screen.findByText("Ya leída");
		expect(screen.getByText("1 sin leer")).toBeVisible();
		expect(
			screen.getAllByRole("button", { name: "Marcar como leída" }),
		).toHaveLength(1);

		await user.click(screen.getByRole("button", { name: "Marcar como leída" }));

		await waitFor(() =>
			expect(patchPaths).toEqual([
				`${NOTIFICATIONS_ENDPOINT}/notif_unread/read`,
			]),
		);
		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: "Marcar como leída" }),
			).toBeNull(),
		);
		await waitFor(() => expect(screen.queryByText("Sin leer")).toBeNull());
		expect(screen.getByText("0 sin leer")).toBeVisible();
	});

	test("Marcar todas como leídas hace PATCH a /notifications/read-all con type BUDGET_THRESHOLD", async () => {
		let items = [
			notification({
				id: "notif_1",
				readAt: null,
				title: "Primera alerta",
			}),
			notification({
				id: "notif_2",
				readAt: null,
				title: "Segunda alerta",
			}),
		];
		let method: string | undefined;
		let body: unknown;

		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => listResponse(items)),
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`),
				async ({ request }) => {
					method = request.method;
					body = await request.json();
					items = items.map((item) => ({
						...item,
						readAt: "2026-11-15T12:00:00.000Z",
					}));

					return HttpResponse.json({
						status: "success",
						data: { markedCount: 2 },
						message: "Notificaciones marcadas como leídas",
					});
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<BudgetAlertsCenter />);

		await screen.findByText("Segunda alerta");
		expect(screen.getByText("2 sin leer")).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Marcar todas como leídas" }),
		);

		await waitFor(() => expect(body).toEqual({ type: "BUDGET_THRESHOLD" }));
		expect(method).toBe("PATCH");
		await waitFor(() => expect(screen.queryByText("Sin leer")).toBeNull());
		expect(screen.getByText("0 sin leer")).toBeVisible();
	});

	test("muestra el estado vacío cuando no hay alertas de presupuesto", async () => {
		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => listResponse([])),
		);

		renderWithProviders(<BudgetAlertsCenter />);

		expect(
			await screen.findByText("No hay alertas de presupuesto."),
		).toBeVisible();
		expect(
			screen.queryByRole("button", { name: "Marcar como leída" }),
		).toBeNull();
	});

	test("muestra el error mapeado y reintenta con refetch", async () => {
		let attempts = 0;
		const alert = notification({
			id: "notif_retry",
			title: "Alerta recuperada",
		});

		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{ status: "error", data: null, message: "No autorizado" },
						{ status: 401 },
					);
				}

				return listResponse([alert]);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<BudgetAlertsCenter />);

		expect(
			await screen.findByText("Tu sesión expiró. Inicia sesión de nuevo."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText("Alerta recuperada")).toBeVisible();
		expect(attempts).toBe(2);
	});
});
