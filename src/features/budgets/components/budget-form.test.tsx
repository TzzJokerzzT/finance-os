// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { QueryClient } from "@tanstack/react-query";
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
import { categoriesListQueryKey } from "@/src/features/movements/hooks/use-categories";
import { CATEGORIES_ENDPOINT } from "@/src/features/movements/services/category-service";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { BUDGETS_QUERY_KEY } from "../hooks/use-budgets";
import { BUDGETS_ENDPOINT } from "../services/budget-service";
import {
	BUDGET_FIXTURE,
	BUDGET_PROGRESS_FIXTURE,
} from "../utils/test-fixtures";
import type {
	BudgetView,
	CreateBudgetPayload,
	UpdateBudgetPayload,
} from "../utils/types";
import { BudgetFormDialog } from "./budget-form";

const CATEGORIES = [
	{
		id: "cat_1",
		workspaceId: "ws_1",
		parentId: null,
		ledgerAccountId: "led_cat_1",
		name: "Alimentación",
		type: "EXPENSE",
		isSystem: false,
		isActive: true,
		createdAt: "2026-11-01T00:00:00.000Z",
		updatedAt: "2026-11-01T00:00:00.000Z",
	},
	{
		id: "cat_2",
		workspaceId: "ws_1",
		parentId: null,
		ledgerAccountId: "led_cat_2",
		name: "Vivienda",
		type: "EXPENSE",
		isSystem: false,
		isActive: true,
		createdAt: "2026-11-01T00:00:00.000Z",
		updatedAt: "2026-11-01T00:00:00.000Z",
	},
	{
		id: "cat_old",
		workspaceId: "ws_1",
		parentId: null,
		ledgerAccountId: "led_cat_old",
		name: "Categoría inactiva",
		type: "EXPENSE",
		isSystem: false,
		isActive: false,
		createdAt: "2026-11-01T00:00:00.000Z",
		updatedAt: "2026-11-01T00:00:00.000Z",
	},
];

function success<T>(data: T, message = "Ok", status = 200) {
	return HttpResponse.json({ status: "success", data, message }, { status });
}

function errorResponse(
	code: string,
	status: number,
	message = "",
	fields: Record<string, string> | null = null,
) {
	return HttpResponse.json(
		{
			status: "error",
			data: null,
			message,
			errors: { code, fields },
		},
		{ status },
	);
}

function setupCategories() {
	server.use(
		http.get(apiUrl(CATEGORIES_ENDPOINT), () =>
			success({
				items: CATEGORIES,
				tree: CATEGORIES.map((category) => ({
					...category,
					children: [],
				})),
			}),
		),
	);
}

async function waitForCategories(queryClient: QueryClient): Promise<void> {
	await waitFor(() =>
		expect(
			queryClient.getQueryData(
				categoriesListQueryKey({ type: "EXPENSE", includeInactive: true }),
			),
		).toBeTruthy(),
	);
}

async function selectOption(
	user: ReturnType<typeof userEvent.setup>,
	buttonName: RegExp,
	optionName: string | RegExp,
) {
	await user.click(screen.getByRole("button", { name: buttonName }));
	await user.click(await screen.findByRole("option", { name: optionName }));
}

async function fillValidCreateForm(
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
	await selectOption(user, /Categoría/, "Alimentación");
	await user.type(screen.getByLabelText("Nombre"), "Alimentación");
	await user.type(screen.getByLabelText("Monto asignado"), "1.500.000");
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	setupCategories();
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("BudgetFormDialog (S1, S5, S8, S9)", () => {
	test("muestra campos, ayudas, valores del mes y casillas de arrastre", async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<BudgetFormDialog
				open
				onOpenChange={() => undefined}
				defaultMonthKey="2026-11"
			/>,
		);

		expect(
			screen.getByRole("heading", { name: "Nuevo presupuesto" }),
		).toBeVisible();
		expect(
			screen.getByText(
				"Asigna un monto a una categoría. El progreso se calcula con los movimientos del periodo elegido.",
			),
		).toBeVisible();
		expect(
			screen.getByText("en pesos colombianos, sin decimales · mínimo $10.000"),
		).toBeVisible();
		expect(screen.getByLabelText("Fecha de inicio")).toHaveValue("2026-11-01");
		expect(screen.getByLabelText("Fecha de fin")).toHaveValue("2026-11-30");
		expect(screen.getByLabelText("Umbrales de alerta")).toHaveValue(
			"70, 90, 100",
		);
		expect(screen.getByRole("button", { name: /Periodo/ })).toHaveTextContent(
			"Mensual",
		);

		const rollover = screen.getByRole("checkbox", {
			name: /Arrastrar el saldo no usado al siguiente periodo/,
		});
		const negative = screen.getByRole("checkbox", {
			name: /Permitir arrastre negativo/,
		});
		expect(negative).toBeDisabled();

		await user.click(rollover);
		expect(rollover).toBeChecked();
		expect(negative).toBeEnabled();
	});

	test("crea un presupuesto con el cuerpo exacto del contrato e invalida", async () => {
		const bodies: CreateBudgetPayload[] = [];
		const onOpenChange = vi.fn();
		const created: BudgetView = { ...BUDGET_FIXTURE, name: "Alimentación" };

		server.use(
			http.post(apiUrl(BUDGETS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateBudgetPayload);
				return success(created, "Presupuesto creado correctamente", 201);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<BudgetFormDialog
				open
				onOpenChange={onOpenChange}
				defaultMonthKey="2026-11"
			/>,
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
		await waitForCategories(queryClient);

		await fillValidCreateForm(user);
		await user.click(screen.getByRole("button", { name: "Crear presupuesto" }));

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					categoryId: "cat_1",
					name: "Alimentación",
					periodType: "MONTHLY",
					startDate: "2026-11-01T05:00:00.000Z",
					endDate: "2026-12-01T04:59:59.999Z",
					limitAmount: 1500000,
					rolloverEnabled: false,
					allowNegativeRollover: false,
					alertThresholds: [70, 90, 100],
				},
			]),
		);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: BUDGETS_QUERY_KEY,
		});
		expect(
			await screen.findByText("Presupuesto creado correctamente"),
		).toBeVisible();
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("un BUDGET_OVERLAP se pinta en Categoría sin cerrar el formulario", async () => {
		const bodies: CreateBudgetPayload[] = [];
		const onOpenChange = vi.fn();

		server.use(
			http.post(apiUrl(BUDGETS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateBudgetPayload);
				return errorResponse("BUDGET_OVERLAP", 409);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<BudgetFormDialog
				open
				onOpenChange={onOpenChange}
				defaultMonthKey="2026-11"
			/>,
		);
		await waitForCategories(queryClient);

		await fillValidCreateForm(user);
		await user.click(screen.getByRole("button", { name: "Crear presupuesto" }));

		expect(
			await screen.findByText(
				"Ya existe un presupuesto para esta categoría en un periodo superpuesto.",
			),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Nuevo presupuesto" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Crear presupuesto" }),
		).toBeVisible();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		expect(bodies).toHaveLength(1);
	});

	test("edita enviando solo los campos cambiados con PATCH", async () => {
		const patches: UpdateBudgetPayload[] = [];
		const onOpenChange = vi.fn();
		const current = {
			...BUDGET_PROGRESS_FIXTURE,
			limitAmount: 1500000,
			alertThresholds: [70, 90, 100],
		};

		server.use(
			http.patch(
				apiUrl(`${BUDGETS_ENDPOINT}/${current.id}`),
				async ({ request }) => {
					patches.push((await request.json()) as UpdateBudgetPayload);
					return success({ ...current, limitAmount: 2000000 });
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(
			<BudgetFormDialog
				open
				onOpenChange={onOpenChange}
				budget={current}
				defaultMonthKey="2026-11"
			/>,
		);

		expect(
			screen.getByRole("heading", { name: "Editar presupuesto" }),
		).toBeVisible();
		const amount = screen.getByLabelText("Monto asignado");
		expect(amount).toHaveValue("1500000");
		await user.clear(amount);
		await user.type(amount, "2.000.000");
		await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

		await waitFor(() => expect(patches).toEqual([{ limitAmount: 2000000 }]));
		expect(
			await screen.findByText("Cambios guardados correctamente"),
		).toBeVisible();
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("al editar muestra «Fecha de inicio» y «Fecha de fin» en la zona del espacio", () => {
		const current = {
			...BUDGET_PROGRESS_FIXTURE,
			limitAmount: 1500000,
			alertThresholds: [70, 90, 100],
		};

		renderWithProviders(
			<BudgetFormDialog
				open
				onOpenChange={vi.fn()}
				budget={current}
				defaultMonthKey="2026-11"
			/>,
		);

		expect(
			screen.getByRole("heading", { name: "Editar presupuesto" }),
		).toBeVisible();
		expect(screen.getByLabelText("Fecha de inicio")).toHaveValue("2026-11-01");
		expect(screen.getByLabelText("Fecha de fin")).toHaveValue("2026-11-30");
	});

	test("un BUDGET_ALREADY_CONSUMED se muestra mapeado en el monto sin cerrar", async () => {
		const onOpenChange = vi.fn();
		const current = {
			...BUDGET_PROGRESS_FIXTURE,
			limitAmount: 1500000,
			alertThresholds: [70, 90, 100],
		};

		server.use(
			http.patch(apiUrl(`${BUDGETS_ENDPOINT}/${current.id}`), () =>
				errorResponse("BUDGET_ALREADY_CONSUMED", 409),
			),
		);

		const user = userEvent.setup();
		renderWithProviders(
			<BudgetFormDialog
				open
				onOpenChange={onOpenChange}
				budget={current}
				defaultMonthKey="2026-11"
			/>,
		);

		const amount = screen.getByLabelText("Monto asignado");
		await user.clear(amount);
		await user.type(amount, "2.000.000");
		await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

		expect(
			await screen.findByText(
				"No puedes cambiar el monto de un presupuesto que ya registra consumo.",
			),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Editar presupuesto" }),
		).toBeVisible();
		expect(screen.getByLabelText("Monto asignado")).toBeVisible();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	test("KAN-297: el cuerpo del diálogo se desplaza y el pie queda fijo", async () => {
		renderWithProviders(
			<BudgetFormDialog
				open
				onOpenChange={() => undefined}
				defaultMonthKey="2026-11"
			/>,
		);

		const dialog = await screen.findByRole("dialog");
		const form = dialog.querySelector("form");
		const body = dialog.querySelector('[data-slot="modal-body"]');

		expect(form).toHaveClass(
			"max-h-[calc(100dvh-2rem)]",
			"min-h-0",
			"flex-1",
			"flex-col",
		);
		expect(body).toHaveClass("overflow-y-auto", "min-h-0", "flex-1");
		expect(dialog.querySelector('[data-slot="modal-footer"]')).not.toBeNull();
	});
});
