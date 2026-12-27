// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, HttpResponse, http } from "msw";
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
import { CATEGORIES_ENDPOINT } from "@/src/features/movements/services/category-service";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { BUDGETS_ENDPOINT } from "../features/budgets/services/budget-service";
import { NOTIFICATIONS_ENDPOINT } from "../features/budgets/services/notification-service";
import {
	BUDGET_PROGRESS_FIXTURE,
	NOTIFICATION_FIXTURE,
} from "../features/budgets/utils/test-fixtures";
import type {
	BudgetProgressView,
	NotificationView,
} from "../features/budgets/utils/types";
import BudgetsView from "./budgets-view";

const MONTHS = [
	"enero",
	"febrero",
	"marzo",
	"abril",
	"mayo",
	"junio",
	"julio",
	"agosto",
	"septiembre",
	"octubre",
	"noviembre",
	"diciembre",
];

const CATEGORIES = [
	{ id: "cat_1", name: "Alimentación" },
	{ id: "cat_2", name: "Vivienda" },
	{ id: "cat_3", name: "Ocio" },
];

function monthLabel(date: Date): string {
	return `${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

function monthBounds(date: Date): { from: string; to: string } {
	const year = date.getFullYear();
	const month = date.getMonth();

	// Límites del mes calendario en America/Bogota (UTC-5).
	return {
		from: new Date(Date.UTC(year, month, 1, 5, 0, 0, 0)).toISOString(),
		to: new Date(Date.UTC(year, month + 1, 1, 4, 59, 59, 999)).toISOString(),
	};
}

function success<T>(data: T, message = "Ok", status = 200) {
	return HttpResponse.json({ status: "success", data, message }, { status });
}

function categoriesResponse() {
	return success({
		items: CATEGORIES.map((category) => ({
			id: category.id,
			workspaceId: "ws_1",
			parentId: null,
			ledgerAccountId: `led_${category.id}`,
			name: category.name,
			type: "EXPENSE",
			isSystem: false,
			isActive: true,
			createdAt: "2026-11-01T00:00:00.000Z",
			updatedAt: "2026-11-01T00:00:00.000Z",
		})),
		tree: [],
	});
}

function notificationsResponse(items: NotificationView[] = []) {
	return success({
		items,
		total: items.length,
		unreadCount: items.filter((item) => item.readAt === null).length,
	});
}

function progressItems(): BudgetProgressView[] {
	return [
		{
			...BUDGET_PROGRESS_FIXTURE,
			id: "bud_vivienda",
			categoryId: "cat_2",
			name: "Vivienda",
			limitAmount: 2000000,
			rolloverAmount: 0,
			effectiveLimit: 2000000,
			spentAmount: 1850000,
			remainingAmount: 150000,
			usagePercent: 92.5,
			healthStatus: "WARNING",
		},
		{
			...BUDGET_PROGRESS_FIXTURE,
			id: "bud_ocio",
			categoryId: "cat_3",
			name: "Ocio",
			limitAmount: 350000,
			rolloverAmount: 0,
			effectiveLimit: 350000,
			spentAmount: 410000,
			remainingAmount: -60000,
			usagePercent: 117.14,
			healthStatus: "EXCEEDED",
		},
		{
			...BUDGET_PROGRESS_FIXTURE,
			id: "bud_1",
			categoryId: "cat_1",
			name: "Alimentación",
			limitAmount: 1600000,
			rolloverAmount: 0,
			effectiveLimit: 1600000,
			spentAmount: 1240000,
			remainingAmount: 360000,
			usagePercent: 77.5,
			healthStatus: "ON_TRACK",
		},
	];
}

function setupCommonHandlers({
	notifications = [],
}: {
	notifications?: NotificationView[];
} = {}) {
	server.use(
		http.get(apiUrl(CATEGORIES_ENDPOINT), () => categoriesResponse()),
		http.get(apiUrl(NOTIFICATIONS_ENDPOINT), () =>
			notificationsResponse(notifications),
		),
	);
}

function setupProgress(
	handler: (url: URL) => Response | Promise<Response> = () =>
		success({ items: progressItems() }),
) {
	server.use(
		http.get(apiUrl(`${BUDGETS_ENDPOINT}/progress`), ({ request }) =>
			handler(new URL(request.url)),
		),
	);
}

function budgetTable(): HTMLElement {
	return screen.getByRole("table", {
		name: /Presupuestos del periodo/,
	});
}

function rowFor(name: string): HTMLTableRowElement {
	return within(budgetTable()).getByRole("row", {
		name: new RegExp(name),
	}) as HTMLTableRowElement;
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

describe("BudgetsView (S1, S2, S4, S5, S6, S8, S9, S11)", () => {
	test("muestra periodo, resumen y filas con estado y progreso accesible", async () => {
		setupCommonHandlers();
		setupProgress();

		const current = new Date();
		const label = monthLabel(current);
		renderWithProviders(<BudgetsView />);

		expect(
			screen.getByRole("heading", { level: 2, name: "Presupuestos" }),
		).toBeVisible();
		expect(
			screen.getByText("cargando los presupuestos del periodo"),
		).toBeVisible();

		expect(
			await screen.findByText(`${label} · 1 categoría en alerta`),
		).toBeVisible();
		expect(screen.getByText(`Asignado en ${label}`)).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Nuevo presupuesto" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: /Periodo del presupuesto/ }),
		).toBeVisible();

		expect(await screen.findByText("Presupuestos por categoría")).toBeVisible();
		expect(
			screen.getByRole("heading", {
				name: "Comparación presupuesto vs real",
			}),
		).toBeVisible();

		const vivienda = rowFor("Vivienda");
		expect(within(vivienda).getByText("alerta")).toBeVisible();
		const progressbar = within(vivienda).getByRole("progressbar");
		expect(progressbar).toHaveAttribute("aria-valuenow", "93");
		expect(progressbar).toHaveAttribute("aria-valuemin", "0");
		expect(progressbar).toHaveAttribute("aria-valuemax", "100");

		const ocio = rowFor("Ocio");
		expect(within(ocio).getByText("excedido")).toBeVisible();
		expect(within(ocio).getByText("$60.000 por encima")).toBeVisible();

		const alimentacion = rowFor("Alimentación");
		expect(within(alimentacion).getByText("en curso")).toBeVisible();
	});

	test("al cambiar el periodo vuelve a consultar el progreso con los límites ISO", async () => {
		setupCommonHandlers();
		const requests: URL[] = [];
		setupProgress((url) => {
			requests.push(url);
			return success({ items: progressItems() });
		});

		const user = userEvent.setup();
		renderWithProviders(<BudgetsView />);

		const current = new Date();
		const currentBounds = monthBounds(current);
		await waitFor(() => expect(requests).toHaveLength(1));
		expect(requests[0]?.searchParams.get("from")).toBe(currentBounds.from);
		expect(requests[0]?.searchParams.get("to")).toBe(currentBounds.to);

		const previous = new Date(current.getFullYear(), current.getMonth() - 1, 1);
		const previousLabel = monthLabel(previous);
		const previousBounds = monthBounds(previous);

		await user.click(
			screen.getByRole("button", { name: /Periodo del presupuesto/ }),
		);
		await user.click(
			await screen.findByRole("option", { name: previousLabel }),
		);

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1]?.searchParams.get("from")).toBe(previousBounds.from);
		expect(requests[1]?.searchParams.get("to")).toBe(previousBounds.to);
		expect(
			await screen.findByText(`Asignado en ${previousLabel}`),
		).toBeVisible();
	});

	test("archivar hace PATCH con estado ARCHIVED", async () => {
		setupCommonHandlers();
		setupProgress(() => success({ items: [progressItems()[0]] }));
		const patches: Array<{ path: string; body: unknown }> = [];

		server.use(
			http.patch(
				apiUrl(`${BUDGETS_ENDPOINT}/:id`),
				async ({ request, params }) => {
					patches.push({
						path: new URL(request.url).pathname,
						body: await request.json(),
					});
					return success({
						...progressItems()[0],
						id: String(params.id),
						status: "ARCHIVED",
					});
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<BudgetsView />);

		await screen.findByText("Presupuestos por categoría");
		const vivienda = rowFor("Vivienda");
		await user.click(
			within(vivienda).getByRole("button", { name: "Archivar" }),
		);

		await waitFor(() =>
			expect(patches).toEqual([
				{
					path: `${BUDGETS_ENDPOINT}/bud_vivienda`,
					body: { status: "ARCHIVED" },
				},
			]),
		);
		expect(
			await screen.findByText("Presupuesto archivado correctamente"),
		).toBeVisible();
	});

	test("muestra el estado vacío con el mes seleccionado y abre el alta", async () => {
		setupCommonHandlers();
		setupProgress(() => success({ items: [] }));

		const user = userEvent.setup();
		renderWithProviders(<BudgetsView />);

		const label = monthLabel(new Date());
		expect(
			await screen.findByText(
				`Aún no hay presupuestos para ${label}. Asigna un monto por categoría para empezar a comparar.`,
			),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Crear presupuesto" }));
		expect(
			screen.getByRole("heading", { name: "Nuevo presupuesto" }),
		).toBeVisible();
	});

	test("muestra carga y luego el error mapeado con Reintentar que vuelve a consultar", async () => {
		setupCommonHandlers();
		let attempts = 0;
		setupProgress(async () => {
			attempts += 1;
			await delay(20);

			if (attempts === 1) {
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "No pudimos cargar los presupuestos.",
					},
					{ status: 500 },
				);
			}

			return success({ items: progressItems() });
		});

		const user = userEvent.setup();
		renderWithProviders(<BudgetsView />);

		expect(
			screen.getByText("cargando los presupuestos del periodo"),
		).toBeVisible();
		expect(
			await screen.findByText("No pudimos cargar los presupuestos."),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		await screen.findByText("Presupuestos por categoría");
		expect(within(budgetTable()).getByText("Vivienda")).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("seleccionar un presupuesto desde el centro de alertas resalta su fila", async () => {
		setupCommonHandlers({
			notifications: [
				{
					...NOTIFICATION_FIXTURE,
					id: "notif_bud_1",
					title: "Alcanzaste el 70 % de tu presupuesto",
					metadata: { budgetId: "bud_1", threshold: 70 },
				},
			],
		});
		setupProgress();

		const user = userEvent.setup();
		renderWithProviders(<BudgetsView />);

		const alert = await screen.findByText(
			"Alcanzaste el 70 % de tu presupuesto",
		);
		expect(alert).toBeVisible();

		await screen.findByText("Presupuestos por categoría");
		const row = rowFor("Alimentación");
		expect(row).not.toHaveAttribute("aria-current");

		await user.click(screen.getByRole("button", { name: "Ver presupuesto" }));

		expect(rowFor("Alimentación")).toHaveAttribute("aria-current", "true");
	});

	test("una alerta de otro periodo cambia el mes seleccionado del presupuesto", async () => {
		const previousDate = new Date();
		previousDate.setDate(1);
		previousDate.setMonth(previousDate.getMonth() - 2);
		previousDate.setDate(15);
		const previousKey = `${previousDate.getFullYear()}-${String(
			previousDate.getMonth() + 1,
		).padStart(2, "0")}`;
		const requestedFrom: string[] = [];

		setupCommonHandlers({
			notifications: [
				{
					...NOTIFICATION_FIXTURE,
					id: "notif_bud_prev",
					title: "Alcanzaste el 90 % de tu presupuesto anterior",
					metadata: { budgetId: "bud_prev", threshold: 90 },
				},
			],
		});
		setupProgress((url) => {
			const from = url.searchParams.get("from") ?? "";
			requestedFrom.push(from);

			return success({
				items: from.startsWith(previousKey)
					? [{ ...BUDGET_PROGRESS_FIXTURE, id: "bud_prev" }]
					: progressItems(),
			});
		});
		server.use(
			http.get(apiUrl(`${BUDGETS_ENDPOINT}/bud_prev`), () =>
				success({
					...BUDGET_PROGRESS_FIXTURE,
					id: "bud_prev",
					startDate: previousDate.toISOString(),
				}),
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<BudgetsView />);

		await screen.findByText("Alcanzaste el 90 % de tu presupuesto anterior");
		await screen.findByText("Presupuestos por categoría");

		await user.click(screen.getByRole("button", { name: "Ver presupuesto" }));

		await waitFor(() =>
			expect(requestedFrom.some((from) => from.startsWith(previousKey))).toBe(
				true,
			),
		);
		await waitFor(() =>
			expect(rowFor("Alimentación")).toHaveAttribute("aria-current", "true"),
		);
	});

	test("la acción Editar abre el formulario con los valores del presupuesto", async () => {
		setupCommonHandlers();
		setupProgress();

		const user = userEvent.setup();
		renderWithProviders(<BudgetsView />);

		await screen.findByText("Presupuestos por categoría");
		const alimentacion = rowFor("Alimentación");
		await user.click(
			within(alimentacion).getByRole("button", { name: "Editar" }),
		);

		expect(
			screen.getByRole("heading", { name: "Editar presupuesto" }),
		).toBeVisible();
		expect(screen.getByLabelText("Nombre")).toHaveValue("Alimentación");
		expect(screen.getByLabelText("Monto asignado")).toHaveValue("1600000");

		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(
			screen.queryByRole("heading", { name: "Editar presupuesto" }),
		).toBeNull();
	});
});
