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
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { DEBTS_ENDPOINT } from "../features/debts/services/debt-service";
import {
	AMORTIZATION_FIXTURE,
	DEBT_FIXTURE,
} from "../features/debts/utils/test-fixtures";
import type { DebtView } from "../features/debts/utils/types";
import DebtsView from "./debts-view";

function debt(overrides: Partial<DebtView>): DebtView {
	return { ...DEBT_FIXTURE, ...overrides };
}

function success<T>(data: T, message = "Ok") {
	return HttpResponse.json({ status: "success", data, message });
}

function setupDebts(items: DebtView[]) {
	server.use(http.get(apiUrl(DEBTS_ENDPOINT), () => success({ items })));
}

function setupDetailHandlers() {
	server.use(
		http.get(apiUrl(`${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}/payments`), () =>
			success({ items: [] }),
		),
		http.get(apiUrl(`${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}/amortization`), () =>
			success(AMORTIZATION_FIXTURE),
		),
	);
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

describe("DebtsView (S1, S5, S9, S11)", () => {
	test("al seleccionar una deuda muestra detalle, tabla de amortización y simulador", async () => {
		setupDebts([DEBT_FIXTURE]);
		setupDetailHandlers();
		const user = userEvent.setup();

		renderWithProviders(<DebtsView />);

		expect(
			screen.getByRole("heading", { level: 2, name: "Deudas y créditos" }),
		).toBeVisible();
		expect(await screen.findByText("1 obligación · COP")).toBeVisible();
		const summary = screen.getByRole("region", {
			name: "Resumen de deudas",
		});
		expect(within(summary).getByText("Deuda total")).toBeVisible();
		expect(within(summary).getByText("$4.500.000")).toBeVisible();

		const list = screen.getByRole("list", { name: "Listado de deudas" });
		const item = within(list).getByRole("listitem");
		await user.click(within(item).getByRole("button", { name: "Ver detalle" }));

		expect(item).toHaveAttribute("aria-current", "true");
		expect(
			await screen.findByRole("heading", {
				name: "Detalle del Crédito libre inversión",
			}),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Tabla de amortización" }),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Simulador de abono extra" }),
		).toBeVisible();
	});

	test("la búsqueda filtra las deudas por nombre o acreedor", async () => {
		const items = [
			DEBT_FIXTURE,
			debt({
				id: "debt_2",
				name: "Tarjeta de consumo",
				creditor: "Davivienda",
				type: "CREDIT_CARD",
				nextDueDate: "2026-04-01T00:00:00.000Z",
			}),
		];
		setupDebts(items);
		const user = userEvent.setup();

		renderWithProviders(<DebtsView />);

		expect(await screen.findByText("2 obligaciones · COP")).toBeVisible();
		const list = screen.getByRole("list", { name: "Listado de deudas" });
		expect(within(list).getAllByRole("listitem")).toHaveLength(2);

		await user.type(screen.getByLabelText("Buscar deudas"), "Davivienda");

		await waitFor(() =>
			expect(within(list).getAllByRole("listitem")).toHaveLength(1),
		);
		expect(within(list).getByText("Tarjeta de consumo")).toBeVisible();
		expect(within(list).queryByText("Crédito libre inversión")).toBeNull();
	});

	test("muestra carga, error mapeado con Reintentar que vuelve a consultar", async () => {
		let attempts = 0;
		server.use(
			http.get(apiUrl(DEBTS_ENDPOINT), async () => {
				attempts += 1;
				await delay(20);

				if (attempts === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "No pudimos cargar las deudas.",
							errors: { code: "INTERNAL_ERROR", fields: null },
						},
						{ status: 500 },
					);
				}

				return success({ items: [DEBT_FIXTURE] });
			}),
		);
		const user = userEvent.setup();

		renderWithProviders(<DebtsView />);

		expect(screen.getByText("Cargando deudas…")).toBeVisible();
		expect(
			await screen.findByText("No pudimos cargar las deudas."),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		const list = await screen.findByRole("list", {
			name: "Listado de deudas",
		});
		expect(within(list).getByText("Crédito libre inversión")).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("muestra el estado vacío y abre el alta", async () => {
		setupDebts([]);
		const user = userEvent.setup();

		renderWithProviders(<DebtsView />);

		expect(
			await screen.findByText(
				"Aún no tienes deudas registradas. Registra tu primera obligación para ver el avance del plan.",
			),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Registrar deuda" }));

		expect(screen.getByRole("heading", { name: "Nueva deuda" })).toBeVisible();
	});
});
