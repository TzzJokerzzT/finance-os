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
import { ACCOUNTS_ENDPOINT } from "@/src/features/accounts/services/account-service";
import type { Account } from "@/src/features/accounts/utils/types";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";
import MovementsView from "@/src/view/movements-view";

import { CATEGORIES_ENDPOINT } from "../services/category-service";
import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import { CATEGORY_FIXTURE, TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import type { Transaction } from "../utils/types";

const navigationState = vi.hoisted(() => ({
	searchParams: new URLSearchParams(),
	replacedUrls: [] as string[],
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({
		replace: (url: string) => {
			navigationState.replacedUrls.push(url);
			const queryIndex = url.indexOf("?");
			navigationState.searchParams = new URLSearchParams(
				queryIndex === -1 ? "" : url.slice(queryIndex + 1),
			);
		},
	}),
	useSearchParams: () => navigationState.searchParams,
}));

const ACCOUNT: Account = {
	id: "acc_1",
	workspaceId: "ws_1",
	ledgerAccountId: "led_1",
	name: "Ahorro principal",
	institution: "Bancolombia",
	type: "SAVINGS",
	nature: "ASSET",
	currency: "COP",
	initialBalance: 1000000,
	currentBalance: 1500000,
	openedAt: "2024-01-15T00:00:00.000Z",
	isActive: true,
	creditLimit: null,
	availableCredit: null,
	billingDay: null,
	paymentDueDay: null,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

function success<T>(data: T, message = "Ok") {
	return HttpResponse.json({ status: "success", data, message });
}

function errorResponse(message: string) {
	return HttpResponse.json(
		{
			status: "error",
			data: null,
			message,
			errors: { code: "INTERNAL_ERROR", fields: null },
		},
		{ status: 500 },
	);
}

function listResponse(items: Transaction[], nextCursor: string | null = null) {
	return success({ items, nextCursor }, "Movimientos obtenidos correctamente");
}

function isDraftsRequest(url: URL): boolean {
	return (
		url.searchParams.get("status") === "DRAFT" &&
		url.searchParams.get("limit") === "100"
	);
}

function setupCatalog() {
	server.use(
		http.get(apiUrl(ACCOUNTS_ENDPOINT), () =>
			success({
				items: [ACCOUNT],
				pagination: { total: 1, limit: 100, offset: 0 },
			}),
		),
		http.get(apiUrl(CATEGORIES_ENDPOINT), () =>
			success({
				items: [CATEGORY_FIXTURE],
				tree: [{ ...CATEGORY_FIXTURE, children: [] }],
			}),
		),
	);
}

function setupTransactions({
	main,
	drafts = [],
}: {
	main?: (url: URL) => Response | Promise<Response>;
	drafts?: Transaction[];
} = {}) {
	server.use(
		http.get(apiUrl(TRANSACTIONS_ENDPOINT), ({ request }) => {
			const url = new URL(request.url);

			if (isDraftsRequest(url)) {
				return listResponse(drafts);
			}

			return main ? main(url) : listResponse([TRANSACTION_FIXTURE], null);
		}),
	);
}

function setUrl(params: Record<string, string>) {
	navigationState.searchParams = new URLSearchParams(params);
}

function lastReplacedUrl(): URL {
	const raw = navigationState.replacedUrls.at(-1);

	if (!raw) {
		throw new Error("No se llamó a router.replace");
	}

	return new URL(raw, "https://api.financeos.invalid");
}

function renderView() {
	return renderWithProviders(<MovementsView />);
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	navigationState.searchParams = new URLSearchParams();
	navigationState.replacedUrls.length = 0;
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("MovementsView", () => {
	test("inicializa los filtros desde la URL y al cambiar uno actualiza la query y limpia el cursor", async () => {
		setupCatalog();
		setupTransactions();
		setUrl({
			search: "mercado",
			type: "EXPENSE",
			accountId: "acc_1",
			categoryId: "cat_1",
			from: "2024-12-01",
			to: "2024-12-31",
			sortBy: "amount",
			sortDir: "asc",
			limit: "10",
			cursor: "cursor_1",
		});

		const user = userEvent.setup();
		renderView();

		expect(screen.getByLabelText("Buscar")).toHaveValue("mercado");
		expect(screen.getByLabelText("Desde")).toHaveValue("2024-12-01");
		expect(screen.getByLabelText("Hasta")).toHaveValue("2024-12-31");
		expect(screen.getByRole("button", { name: /Tipo/ })).toHaveTextContent(
			"Gasto",
		);
		expect(
			screen.getByRole("button", { name: /Ordenar por/ }),
		).toHaveTextContent("Monto");
		expect(screen.getByRole("button", { name: /Dirección/ })).toHaveTextContent(
			"Ascendente",
		);
		await waitFor(() =>
			expect(screen.getByRole("button", { name: /Cuenta/ })).toHaveTextContent(
				"Ahorro principal",
			),
		);
		expect(screen.getByRole("button", { name: /Categoría/ })).toHaveTextContent(
			"Alimentación",
		);

		await user.click(screen.getByRole("button", { name: /Tipo/ }));
		await user.click(await screen.findByRole("option", { name: "Ingreso" }));

		const params = lastReplacedUrl().searchParams;

		expect(params.get("search")).toBe("mercado");
		expect(params.get("type")).toBe("INCOME");
		expect(params.get("accountId")).toBe("acc_1");
		expect(params.get("categoryId")).toBe("cat_1");
		expect(params.get("from")).toBe("2024-12-01");
		expect(params.get("to")).toBe("2024-12-31");
		expect(params.get("sortBy")).toBe("amount");
		expect(params.get("sortDir")).toBe("asc");
		expect(params.get("limit")).toBe("10");
		expect(params.has("cursor")).toBe(false);
	});

	test("la petición a la API lleva los filtros de la URL convertidos", async () => {
		setupCatalog();
		let mainUrl: URL | undefined;

		setupTransactions({
			main: (url) => {
				mainUrl = url;
				return listResponse([TRANSACTION_FIXTURE]);
			},
		});
		setUrl({
			search: "mercado",
			type: "EXPENSE",
			accountId: "acc_1",
			categoryId: "cat_1",
			status: "POSTED",
			from: "2024-12-01",
			to: "2024-12-31",
			sortBy: "amount",
			sortDir: "asc",
			limit: "10",
			cursor: "cursor_1",
		});

		renderView();

		expect(
			await screen.findByText(TRANSACTION_FIXTURE.description),
		).toBeVisible();
		if (!mainUrl) {
			throw new Error("No se pidió el listado principal");
		}

		const params = mainUrl.searchParams;

		expect(params.get("search")).toBe("mercado");
		expect(params.get("type")).toBe("EXPENSE");
		expect(params.get("accountId")).toBe("acc_1");
		expect(params.get("categoryId")).toBe("cat_1");
		expect(params.get("status")).toBe("POSTED");
		expect(params.get("from")).toBe("2024-12-01T05:00:00.000Z");
		expect(params.get("to")).toBe("2025-01-01T04:59:59.999Z");
		expect(params.get("sortBy")).toBe("amount");
		expect(params.get("sortDir")).toBe("asc");
		expect(params.get("limit")).toBe("10");
		expect(params.get("cursor")).toBe("cursor_1");
	});

	test("«Hoy» usa los límites locales del espacio (primer día del mes incluido)", async () => {
		setupCatalog();
		let mainUrl: URL | undefined;

		setupTransactions({
			main: (url) => {
				mainUrl = url;
				return listResponse([TRANSACTION_FIXTURE]);
			},
		});
		setUrl({ from: "2026-12-01", to: "2026-12-01" });

		renderView();

		await screen.findByText(TRANSACTION_FIXTURE.description);
		expect(mainUrl?.searchParams.get("from")).toBe("2026-12-01T05:00:00.000Z");
		expect(mainUrl?.searchParams.get("to")).toBe("2026-12-02T04:59:59.999Z");
	});

	test("cambiar el orden actualiza sortBy y sortDir y reinicia el cursor", async () => {
		setupCatalog();
		setupTransactions();
		setUrl({ cursor: "cursor_1" });

		const user = userEvent.setup();
		const { rerender } = renderView();

		await screen.findByText(TRANSACTION_FIXTURE.description);
		await user.click(screen.getByRole("button", { name: /Ordenar por/ }));
		await user.click(await screen.findByRole("option", { name: "Monto" }));

		let params = lastReplacedUrl().searchParams;

		expect(params.get("sortBy")).toBe("amount");
		expect(params.has("cursor")).toBe(false);

		rerender(<MovementsView />);
		await user.click(screen.getByRole("button", { name: /Dirección/ }));
		await user.click(await screen.findByRole("option", { name: "Ascendente" }));

		params = lastReplacedUrl().searchParams;

		expect(params.get("sortBy")).toBe("amount");
		expect(params.get("sortDir")).toBe("asc");
		expect(params.has("cursor")).toBe(false);
	});

	test("Siguiente usa nextCursor y Anterior vuelve al cursor anterior", async () => {
		const page1: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_page_1",
			description: "Movimiento página 1",
		};
		const page2: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_page_2",
			description: "Movimiento página 2",
		};
		const page3: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_page_3",
			description: "Movimiento página 3",
		};

		setupCatalog();
		setupTransactions({
			main: (url) => {
				const cursor = url.searchParams.get("cursor");

				if (!cursor) {
					return listResponse([page1], "cursor_2");
				}

				if (cursor === "cursor_2") {
					return listResponse([page2], "cursor_3");
				}

				return listResponse([page3]);
			},
		});

		const user = userEvent.setup();
		const { rerender } = renderView();

		await screen.findByText(page1.description);
		expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Siguiente" })).toBeEnabled();

		await user.click(screen.getByRole("button", { name: "Siguiente" }));
		expect(lastReplacedUrl().searchParams.get("cursor")).toBe("cursor_2");

		rerender(<MovementsView />);
		await screen.findByText(page2.description);
		await user.click(screen.getByRole("button", { name: "Siguiente" }));
		expect(lastReplacedUrl().searchParams.get("cursor")).toBe("cursor_3");

		rerender(<MovementsView />);
		await screen.findByText(page3.description);
		expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();

		await user.click(screen.getByRole("button", { name: "Anterior" }));
		expect(lastReplacedUrl().searchParams.get("cursor")).toBe("cursor_2");

		rerender(<MovementsView />);
		await screen.findByText(page2.description);
		await user.click(screen.getByRole("button", { name: "Anterior" }));
		expect(lastReplacedUrl().searchParams.has("cursor")).toBe(false);

		rerender(<MovementsView />);
		await screen.findByText(page1.description);
		expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
	});

	test("muestra Cargando mientras llega el listado y omite filtros vacíos", async () => {
		setupCatalog();
		let release = () => {
			// Se reemplaza cuando la promesa se construye.
		};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let mainParams: URLSearchParams | undefined;

		setupTransactions({
			main: async (url) => {
				mainParams = url.searchParams;
				await gate;
				return listResponse([TRANSACTION_FIXTURE]);
			},
		});

		renderView();

		expect(screen.getByText("Cargando")).toBeVisible();
		release();
		expect(
			await screen.findByText(TRANSACTION_FIXTURE.description),
		).toBeVisible();
		if (!mainParams) {
			throw new Error("No se pidió el listado principal");
		}

		expect(mainParams.has("search")).toBe(false);
		expect(mainParams.has("type")).toBe(false);
		expect(mainParams.has("from")).toBe(false);
		expect(mainParams.has("to")).toBe(false);
	});

	test("muestra Error y reintenta con refetch", async () => {
		setupCatalog();
		let attempts = 0;

		setupTransactions({
			main: () => {
				attempts += 1;

				if (attempts === 1) {
					return errorResponse("No pudimos cargar los movimientos.");
				}

				return listResponse([TRANSACTION_FIXTURE]);
			},
		});

		const user = userEvent.setup();
		renderView();

		expect(
			await screen.findByText("No pudimos cargar los movimientos."),
		).toBeVisible();
		expect(screen.getByText("Error")).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(
			await screen.findByText(TRANSACTION_FIXTURE.description),
		).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("muestra el estado vacío y Limpiar filtros reinicia la URL", async () => {
		setupCatalog();
		setupTransactions({ main: () => listResponse([]) });
		setUrl({ search: "nada", cursor: "cursor_1" });

		const user = userEvent.setup();
		renderView();

		expect(
			await screen.findByRole("heading", {
				name: "Ningún movimiento coincide",
			}),
		).toBeVisible();
		expect(
			screen.getByText(
				"Los filtros activos no devuelven resultados en el periodo seleccionado. Ajusta el rango de fechas o empieza de nuevo.",
			),
		).toBeVisible();

		const emptyHeading = screen.getByRole("heading", {
			name: "Ningún movimiento coincide",
		});
		const emptySection = emptyHeading.closest("section");

		if (!emptySection) {
			throw new Error("El estado vacío debe estar en una sección");
		}

		await user.click(
			within(emptySection).getByRole("button", { name: "Limpiar filtros" }),
		);

		expect(navigationState.replacedUrls.at(-1)).toBe("/dashboard/movimientos");
	});

	test("marca con Revertida una fila revertida y muestra la etiqueta Reversión", async () => {
		const reversed: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_original",
			description: "Compra revertida",
			reversedAt: "2025-01-02T00:00:00.000Z",
		};
		const reversal: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_reversal",
			type: "REVERSAL",
			reversalOfId: reversed.id,
			description: "Reversión de compra",
		};

		setupCatalog();
		setupTransactions({ main: () => listResponse([reversed, reversal]) });
		renderView();

		const reversedButton = await screen.findByRole("button", {
			name: "Compra revertida",
		});
		const reversedRow = reversedButton.closest("tr");

		if (!reversedRow) {
			throw new Error("La fila revertida debe existir");
		}

		expect(within(reversedRow).getByText("Revertida")).toBeVisible();
		expect(within(reversedRow).getByText("Ahorro principal")).toBeVisible();
		expect(within(reversedRow).getByText("Alimentación")).toBeVisible();

		const reversalButton = screen.getByRole("button", {
			name: "Reversión de compra",
		});
		const reversalRow = reversalButton.closest("tr");

		if (!reversalRow) {
			throw new Error("La fila de reversión debe existir");
		}

		expect(within(reversalRow).getByText("Reversión")).toBeVisible();
	});

	test("al hacer clic en una fila se abre el detalle del movimiento", async () => {
		setupCatalog();
		setupTransactions();
		let detailId: string | undefined;

		server.use(
			http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/:id`), ({ params }) => {
				detailId = String(params.id);
				return success(
					TRANSACTION_FIXTURE,
					"Movimiento obtenido correctamente",
				);
			}),
		);

		const user = userEvent.setup();
		renderView();

		await user.click(
			await screen.findByRole("button", {
				name: TRANSACTION_FIXTURE.description,
			}),
		);

		expect(
			await screen.findByRole("heading", { name: "Detalle del movimiento" }),
		).toBeVisible();
		await waitFor(() => expect(detailId).toBe(TRANSACTION_FIXTURE.id));
	});

	test("el botón Nuevo movimiento abre el diálogo de alta", async () => {
		setupCatalog();
		setupTransactions({ main: () => listResponse([]) });

		const user = userEvent.setup();
		renderView();

		await user.click(screen.getByRole("button", { name: "Nuevo movimiento" }));

		expect(
			await screen.findByRole("heading", { name: "Nuevo movimiento" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		).toBeVisible();
	});

	test("Editar en un borrador abre el formulario con ese borrador", async () => {
		const draft: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_draft",
			status: "DRAFT",
			description: "Compra en borrador",
		};

		setupCatalog();
		setupTransactions({ main: () => listResponse([]), drafts: [draft] });

		const user = userEvent.setup();
		renderView();

		await screen.findByText(draft.description);
		await user.click(screen.getByRole("button", { name: "Editar" }));

		expect(
			await screen.findByRole("heading", { name: "Editar borrador" }),
		).toBeVisible();
		expect(screen.getByLabelText("Descripción")).toHaveValue(draft.description);
		expect(screen.getByLabelText("Monto")).toHaveValue(String(draft.amount));
	});
});
