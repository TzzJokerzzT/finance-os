// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor, within } from "@testing-library/react";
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

import { PeriodProvider } from "@/src/features/analytics/period/period-context";
import { ANALYTICS_ENDPOINT } from "@/src/features/analytics/services/analytics-service";
import { NOTIFICATIONS_ENDPOINT } from "@/src/features/analytics/services/notification-service";
import {
	ANALYTICS_OVERVIEW_FIXTURE,
	EMPTY_OVERVIEW_FIXTURE,
	NOTIFICATION_FIXTURE,
	NOTIFICATION_LIST_FIXTURE,
	NOTIFICATION_UNREAD_COUNT_FIXTURE,
} from "@/src/features/analytics/utils/test-fixtures";
import type {
	NotificationListData,
	NotificationView,
} from "@/src/features/analytics/utils/types";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import DashboardView from "./dashboard-view";

const nav = vi.hoisted(() => ({
	pathname: "/dashboard",
	search: "",
	replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	usePathname: () => nav.pathname,
	useRouter: () => ({ replace: nav.replace }),
	useSearchParams: () => new URLSearchParams(nav.search),
}));

function success<T>(data: T) {
	return HttpResponse.json({
		status: "success",
		data,
		message: "Operación exitosa",
	});
}

function renderDashboard() {
	return renderWithProviders(
		<PeriodProvider>
			<DashboardView />
		</PeriodProvider>,
	);
}

function notificationState(
	initial: NotificationView[] = NOTIFICATION_LIST_FIXTURE.items,
) {
	const state = {
		items: initial.map((item) => ({ ...item })),
		listRequests: 0,
	};
	const listResponse = (): NotificationListData => ({
		items: state.items,
		total: state.items.length,
		unreadCount: state.items.filter((item) => item.readAt === null).length,
	});

	return { state, listResponse };
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	nav.search = "";
	nav.replace.mockReset();
	server.use(
		http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), () =>
			success(ANALYTICS_OVERVIEW_FIXTURE),
		),
		http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () =>
			success(NOTIFICATION_LIST_FIXTURE),
		),
		http.get(apiUrl(`${NOTIFICATIONS_ENDPOINT}/unread-count`), () =>
			success(NOTIFICATION_UNREAD_COUNT_FIXTURE),
		),
	);
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});

afterAll(() => {
	close();
});

describe("DashboardView (S1, S3, S5, S6)", () => {
	test("muestra KPIs por moneda, transacciones recientes y alertas", async () => {
		let overviewUrl: URL | undefined;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), ({ request }) => {
				overviewUrl = new URL(request.url);
				return success(ANALYTICS_OVERVIEW_FIXTURE);
			}),
		);

		renderDashboard();

		expect(
			screen.getByRole("heading", { level: 2, name: "Panel financiero" }),
		).toBeVisible();

		const copHeading = await screen.findByRole("heading", {
			name: "Moneda COP",
		});
		const copArticle = copHeading.closest("article");
		expect(copArticle).not.toBeNull();
		const cop = within(copArticle as HTMLElement);
		expect(cop.getByText("Patrimonio neto")).toBeVisible();
		expect(cop.getByText("$48.250.000")).toBeVisible();
		expect(cop.getByText("Saldo disponible")).toBeVisible();
		expect(cop.getByText("$4.220.000")).toBeVisible();
		expect(cop.getByText("Ingresos")).toBeVisible();
		expect(cop.getByText("$12.000.000")).toBeVisible();
		expect(cop.getByText("Gastos")).toBeVisible();
		expect(cop.getByText("$8.500.000")).toBeVisible();
		expect(cop.getByText("Flujo neto")).toBeVisible();
		expect(cop.getByText("$3.500.000")).toBeVisible();
		expect(cop.getByText("Deuda total")).toBeVisible();
		expect(cop.getByText("$12.750.000")).toBeVisible();
		expect(cop.getByText("Ahorro acumulado")).toBeVisible();
		expect(cop.getByText("$5.000.000")).toBeVisible();

		const usdHeading = screen.getByRole("heading", { name: "Moneda USD" });
		expect(
			within(usdHeading.closest("article") as HTMLElement).getByText("$2.500"),
		).toBeVisible();

		expect(overviewUrl?.searchParams.get("preset")).toBe("THIS_MONTH");

		expect(await screen.findByText("Mercado semanal")).toBeVisible();
		expect(screen.getByText("Salario noviembre")).toBeVisible();
		expect(screen.getByText("Alimentación")).toBeVisible();

		expect(await screen.findByText(NOTIFICATION_FIXTURE.title)).toBeVisible();
		expect(screen.getByText("Advertencia")).toBeVisible();
		expect(screen.getByText("Gasto inusual")).toBeVisible();
		expect(screen.getByText("Sin leer")).toBeVisible();
		expect(screen.getByText("Leída")).toBeVisible();
		expect(screen.getAllByText(/sin leer/).length).toBeGreaterThan(0);
	});

	test("usa el periodo global de la URL en la consulta de analítica", async () => {
		let overviewUrl: URL | undefined;
		nav.search = "preset=CUSTOM&from=2026-01-01&to=2026-03-31";
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), ({ request }) => {
				overviewUrl = new URL(request.url);
				return success(ANALYTICS_OVERVIEW_FIXTURE);
			}),
		);

		renderDashboard();

		await waitFor(() =>
			expect(overviewUrl?.searchParams.get("preset")).toBe("CUSTOM"),
		);
		expect(overviewUrl?.searchParams.get("from")).toBe("2026-01-01");
		expect(overviewUrl?.searchParams.get("to")).toBe("2026-03-31");
	});

	test("marcar una alerta como leída hace PATCH e invalida el listado", async () => {
		const { state, listResponse } = notificationState([
			NOTIFICATION_FIXTURE,
			NOTIFICATION_LIST_FIXTURE.items[1] as NotificationView,
		]);
		let readPath: string | undefined;
		let readMethod: string | undefined;
		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => {
				state.listRequests += 1;
				return success(listResponse());
			}),
			http.get(apiUrl(`${NOTIFICATIONS_ENDPOINT}/unread-count`), () =>
				success(NOTIFICATION_UNREAD_COUNT_FIXTURE),
			),
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/${NOTIFICATION_FIXTURE.id}/read`),
				({ request }) => {
					readMethod = request.method;
					readPath = new URL(request.url).pathname;
					const target = state.items.find(
						(item) => item.id === NOTIFICATION_FIXTURE.id,
					);
					if (!target) {
						return HttpResponse.json(
							{ status: "error", data: null, message: "" },
							{ status: 404 },
						);
					}
					target.readAt = "2026-11-16T10:00:00.000Z";
					return success(target);
				},
			),
		);
		const user = userEvent.setup();

		renderDashboard();

		await screen.findByText(NOTIFICATION_FIXTURE.title);
		await user.click(screen.getByRole("button", { name: "Marcar como leída" }));

		await waitFor(() =>
			expect(readPath).toBe(
				`${NOTIFICATIONS_ENDPOINT}/${NOTIFICATION_FIXTURE.id}/read`,
			),
		);
		expect(readMethod).toBe("PATCH");
		await waitFor(() => expect(state.listRequests).toBeGreaterThanOrEqual(2));
		expect(
			screen.queryByRole("button", { name: "Marcar como leída" }),
		).toBeNull();
	});

	test("marcar todas como leídas hace PATCH a read-all e invalida", async () => {
		const { state, listResponse } = notificationState();
		let readAllPath: string | undefined;
		let readAllMethod: string | undefined;
		server.use(
			http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () => {
				state.listRequests += 1;
				return success(listResponse());
			}),
			http.get(apiUrl(`${NOTIFICATIONS_ENDPOINT}/unread-count`), () =>
				success(NOTIFICATION_UNREAD_COUNT_FIXTURE),
			),
			http.patch(
				apiUrl(`${NOTIFICATIONS_ENDPOINT}/read-all`),
				({ request }) => {
					readAllMethod = request.method;
					readAllPath = new URL(request.url).pathname;
					for (const item of state.items) {
						item.readAt = "2026-11-16T11:00:00.000Z";
					}
					return success({ markedCount: state.items.length });
				},
			),
		);
		const user = userEvent.setup();

		renderDashboard();

		await screen.findByText(NOTIFICATION_FIXTURE.title);
		await user.click(
			screen.getByRole("button", { name: "Marcar todas como leídas" }),
		);

		await waitFor(() =>
			expect(readAllPath).toBe(`${NOTIFICATIONS_ENDPOINT}/read-all`),
		);
		expect(readAllMethod).toBe("PATCH");
		await waitFor(() => expect(state.listRequests).toBeGreaterThanOrEqual(2));
		expect(
			screen.queryByRole("button", { name: "Marcar como leída" }),
		).toBeNull();
	});

	test("muestra el estado vacío con el mensaje de emptyState", async () => {
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), () =>
				success(EMPTY_OVERVIEW_FIXTURE),
			),
		);

		renderDashboard();

		expect(
			await screen.findByText(
				"No hay movimientos registrados en el periodo seleccionado.",
			),
		).toBeVisible();
		expect(screen.queryByText("Patrimonio neto")).toBeNull();
	});

	test("muestra carga, error en español con Reintentar que vuelve a consultar", async () => {
		let attempts = 0;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), async () => {
				attempts += 1;
				if (attempts === 1) {
					await new Promise((resolve) => setTimeout(resolve, 20));
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "",
							errors: { code: "INVALID_PERIOD_RANGE", fields: null },
						},
						{ status: 400 },
					);
				}
				return success(ANALYTICS_OVERVIEW_FIXTURE);
			}),
		);
		const user = userEvent.setup();

		renderDashboard();

		expect(screen.getByText("Cargando panel financiero…")).toBeVisible();
		expect(
			await screen.findByText(
				"El periodo o rango de fechas indicado no es válido.",
			),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		await waitFor(() =>
			expect(
				screen.queryByText(
					"El periodo o rango de fechas indicado no es válido.",
				),
			).toBeNull(),
		);
		expect(screen.getByText("$48.250.000")).toBeVisible();
	});
});
