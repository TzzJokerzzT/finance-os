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

import { toastQueue } from "@/src/components/ui/toast";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";
import CategoriesView from "@/src/view/categories-view";

import { CATEGORIES_ENDPOINT } from "../services/category-service";
import type {
	Category,
	CategoryTreeNode,
	CreateCategoryPayload,
	UpdateCategoryPayload,
} from "../utils/types";

function makeCategory(
	overrides: Partial<Category> & Pick<Category, "id" | "name">,
): Category {
	return {
		workspaceId: "ws_1",
		parentId: null,
		ledgerAccountId: `led_${overrides.id}`,
		type: "EXPENSE",
		isSystem: false,
		isActive: true,
		createdAt: "2024-01-15T10:00:00.000Z",
		updatedAt: "2024-01-15T10:00:00.000Z",
		...overrides,
	};
}

function buildTree(items: Category[]): CategoryTreeNode[] {
	const childrenByParent = new Map<string | null, Category[]>();

	for (const item of items) {
		const siblings = childrenByParent.get(item.parentId) ?? [];
		siblings.push(item);
		childrenByParent.set(item.parentId, siblings);
	}

	const build = (parentId: string | null): CategoryTreeNode[] =>
		(childrenByParent.get(parentId) ?? []).map((category) => ({
			...category,
			children: build(category.id),
		}));

	return build(null);
}

function listResponse(items: Category[]) {
	return HttpResponse.json({
		status: "success",
		data: { items, tree: buildTree(items) },
		message: "Categorías obtenidas correctamente",
	});
}

function createdResponse(category: Category) {
	return HttpResponse.json(
		{
			status: "success",
			data: category,
			message: "Categoría creada correctamente",
		},
		{ status: 201 },
	);
}

function updatedResponse(category: Category) {
	return HttpResponse.json({
		status: "success",
		data: category,
		message: "Categoría actualizada correctamente",
	});
}

const EXPENSE_PARENT = makeCategory({
	id: "cat_food",
	name: "Alimentación",
});

const EXPENSE_CHILD = makeCategory({
	id: "cat_market",
	name: "Mercado",
	parentId: "cat_food",
});

const INCOME_PARENT = makeCategory({
	id: "cat_salary",
	name: "Salario",
	type: "INCOME",
});

const INCOME_CHILD = makeCategory({
	id: "cat_freelance",
	name: "Freelance",
	type: "INCOME",
	parentId: "cat_salary",
});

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

describe("CategoriesView", () => {
	test("muestra el árbol agrupado por tipo con pestañas Ingresos y Gastos", async () => {
		const requestedUrls: URL[] = [];

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), ({ request }) => {
				requestedUrls.push(new URL(request.url));
				return listResponse([
					EXPENSE_PARENT,
					EXPENSE_CHILD,
					INCOME_PARENT,
					INCOME_CHILD,
				]);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<CategoriesView />);

		expect(
			screen.getByRole("heading", { level: 2, name: "Categorías" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Nueva categoría" }),
		).toBeVisible();
		expect(screen.getByText("Cargando categorías…")).toBeVisible();

		expect(await screen.findByText("Alimentación")).toBeVisible();
		expect(screen.getByText("Mercado")).toBeVisible();
		expect(screen.queryByText("Salario")).toBeNull();
		expect(requestedUrls[0]?.searchParams.get("includeInactive")).toBe("true");

		expect(screen.getByRole("tab", { name: "Ingresos" })).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "Gastos" })).toBeInTheDocument();

		await user.click(screen.getByRole("tab", { name: "Ingresos" }));

		expect(await screen.findByText("Salario")).toBeVisible();
		expect(screen.getByText("Freelance")).toBeVisible();
		expect(screen.queryByText("Alimentación")).toBeNull();
	});

	test("Agregar subcategoría preselecciona el padre y envía name, type y parentId", async () => {
		const items: Category[] = [EXPENSE_PARENT];
		const bodies: CreateCategoryPayload[] = [];

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () => listResponse(items)),
			http.post(apiUrl(CATEGORIES_ENDPOINT), async ({ request }) => {
				const body = (await request.json()) as CreateCategoryPayload;
				bodies.push(body);
				const created = makeCategory({
					id: "cat_market",
					name: body.name,
					parentId: body.parentId ?? null,
					type: body.type,
				});
				items.push(created);
				return createdResponse(created);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<CategoriesView />);

		await screen.findByText("Alimentación");
		const parentItem = screen.getByText("Alimentación").closest("li");
		expect(parentItem).not.toBeNull();
		await user.click(
			within(parentItem as HTMLElement).getByRole("button", {
				name: "Agregar subcategoría",
			}),
		);

		expect(screen.getByLabelText("Nombre")).toBeVisible();
		expect(
			screen.getByRole("button", { name: /Categoría padre/ }),
		).toHaveTextContent("Alimentación");

		await user.type(screen.getByLabelText("Nombre"), "Mercado");
		await user.click(screen.getByRole("button", { name: "Crear categoría" }));

		await waitFor(() =>
			expect(bodies).toEqual([
				{ name: "Mercado", type: "EXPENSE", parentId: "cat_food" },
			]),
		);
		expect(
			await screen.findByText("Categoría creada correctamente"),
		).toBeVisible();
		expect(await screen.findByText("Mercado")).toBeVisible();
		expect(screen.queryByLabelText("Nombre")).toBeNull();
	});

	test("bloquea un nombre duplicado entre hermanos antes de llamar a la API", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () =>
				listResponse([EXPENSE_PARENT, EXPENSE_CHILD]),
			),
			http.post(apiUrl(CATEGORIES_ENDPOINT), () => {
				attempts += 1;
				return createdResponse(EXPENSE_CHILD);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<CategoriesView />);

		await screen.findByText("Alimentación");
		const parentItem = screen.getByText("Alimentación").closest("li");
		await user.click(
			within(parentItem as HTMLElement).getAllByRole("button", {
				name: "Agregar subcategoría",
			})[0],
		);

		await user.type(screen.getByLabelText("Nombre"), "  mercado  ");
		await user.click(screen.getByRole("button", { name: "Crear categoría" }));

		expect(
			await screen.findByText("Ya existe una categoría con ese nombre"),
		).toBeVisible();
		expect(screen.getByLabelText("Nombre")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(attempts).toBe(0);
	});

	test("un 409 CATEGORY_NAME_TAKEN del backend se pinta en el campo nombre", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () => listResponse([])),
			http.post(apiUrl(CATEGORIES_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "CATEGORY_NAME_TAKEN", fields: null },
					},
					{ status: 409 },
				);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<CategoriesView />);

		await screen.findByText("Aún no tienes categorías");
		await user.click(screen.getByRole("button", { name: "Nueva categoría" }));
		await user.type(screen.getByLabelText("Nombre"), "Salud");
		await user.click(screen.getByRole("button", { name: "Crear categoría" }));

		expect(
			await screen.findByText("Ya existe una categoría con ese nombre."),
		).toBeVisible();
		expect(screen.getByLabelText("Nombre")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(screen.getByLabelText("Nombre")).toHaveValue("Salud");
		expect(
			screen.getByRole("button", { name: "Crear categoría" }),
		).toBeVisible();
		expect(attempts).toBe(1);
	});

	test("desactivar y activar envían PATCH con isActive e invalidan el listado", async () => {
		const items: Category[] = [{ ...EXPENSE_PARENT }];
		const patches: Array<{ id: string; body: UpdateCategoryPayload }> = [];
		let listRequests = 0;

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () => {
				listRequests += 1;
				return listResponse(items);
			}),
			http.patch(
				apiUrl(`${CATEGORIES_ENDPOINT}/${EXPENSE_PARENT.id}`),
				async ({ request }) => {
					const body = (await request.json()) as UpdateCategoryPayload;
					patches.push({ id: EXPENSE_PARENT.id, body });
					items[0] = { ...EXPENSE_PARENT, ...body };
					return updatedResponse(items[0]);
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<CategoriesView />);

		await screen.findByText("Alimentación");
		await user.click(screen.getByRole("button", { name: "Desactivar" }));

		await waitFor(() =>
			expect(patches).toEqual([
				{ id: EXPENSE_PARENT.id, body: { isActive: false } },
			]),
		);
		expect(await screen.findByText("Inactiva")).toBeVisible();
		await waitFor(() => expect(listRequests).toBeGreaterThanOrEqual(2));

		await user.click(screen.getByRole("button", { name: "Activar" }));

		await waitFor(() => expect(patches).toHaveLength(2));
		expect(patches[1]).toEqual({
			id: EXPENSE_PARENT.id,
			body: { isActive: true },
		});
		await waitFor(() => expect(listRequests).toBeGreaterThanOrEqual(3));
		expect(
			await screen.findByRole("button", { name: "Desactivar" }),
		).toBeVisible();
	});

	test("marca las categorías inactivas en el árbol", async () => {
		const inactive = makeCategory({
			id: "cat_transport",
			name: "Transporte",
			isActive: false,
		});

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () =>
				listResponse([EXPENSE_PARENT, inactive]),
			),
		);

		renderWithProviders(<CategoriesView />);

		expect(await screen.findByText("Transporte")).toBeVisible();
		const inactiveItem = screen.getByText("Transporte").closest("li");
		expect(inactiveItem).not.toBeNull();
		expect(
			within(inactiveItem as HTMLElement).getByText("Inactiva"),
		).toBeVisible();
		expect(
			within(inactiveItem as HTMLElement).getByRole("button", {
				name: "Activar",
			}),
		).toBeVisible();
		const activeItem = screen.getByText("Alimentación").closest("li");
		expect(
			within(activeItem as HTMLElement).queryByText("Inactiva"),
		).toBeNull();
	});

	test("muestra el estado vacío y permite abrir el alta", async () => {
		server.use(http.get(apiUrl(CATEGORIES_ENDPOINT), () => listResponse([])));

		const user = userEvent.setup();
		renderWithProviders(<CategoriesView />);

		expect(await screen.findByText("Aún no tienes categorías")).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Nueva categoría" }));

		expect(screen.getByLabelText("Nombre")).toBeVisible();
	});

	test("muestra el error del listado y reintenta con refetch", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "No pudimos cargar las categorías.",
						},
						{ status: 500 },
					);
				}

				return listResponse([EXPENSE_PARENT]);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<CategoriesView />);

		expect(
			await screen.findByText("No pudimos cargar las categorías."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText("Alimentación")).toBeVisible();
		expect(attempts).toBe(2);
	});
});
