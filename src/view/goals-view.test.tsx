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
import { ACCOUNTS_ENDPOINT } from "@/src/features/accounts/services/account-service";
import type { Account } from "@/src/features/accounts/utils/types";
import { GOALS_ENDPOINT } from "@/src/features/goals/services/goal-service";
import { GOAL_FIXTURE } from "@/src/features/goals/utils/test-fixtures";
import type { SavingsGoalView } from "@/src/features/goals/utils/types";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import GoalsView from "./goals-view";

const ACCOUNT_SAVINGS: Account = {
	id: "acc_1",
	workspaceId: "ws_1",
	ledgerAccountId: "led_1",
	name: "Ahorros",
	institution: "Banco",
	type: "SAVINGS",
	nature: "ASSET",
	currency: "COP",
	initialBalance: 8000000,
	currentBalance: 8940000,
	openedAt: "2024-01-15T00:00:00.000Z",
	isActive: true,
	creditLimit: null,
	availableCredit: null,
	billingDay: null,
	paymentDueDay: null,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

const ACCOUNTS = [ACCOUNT_SAVINGS];

const COMPLETED_GOAL: SavingsGoalView = {
	...GOAL_FIXTURE,
	id: "goal_done",
	name: "Curso de inglés",
	status: "COMPLETED",
	accumulatedAmount: 5000000,
	remainingAmount: 0,
	progressPercent: 100,
};

const CONTRIBUTIONS_ENDPOINT = `${GOALS_ENDPOINT}/${GOAL_FIXTURE.id}/contributions`;

function accountsResponse() {
	return HttpResponse.json({
		status: "success",
		data: {
			items: ACCOUNTS,
			pagination: { total: ACCOUNTS.length, limit: 100, offset: 0 },
		},
		message: "Cuentas obtenidas correctamente",
	});
}

function goalsResponse(items: SavingsGoalView[]) {
	return HttpResponse.json({
		status: "success",
		data: { items },
		message: "Metas obtenidas correctamente",
	});
}

function setupGoals(items: SavingsGoalView[]) {
	server.use(http.get(apiUrl(GOALS_ENDPOINT), () => goalsResponse(items)));
}

function progressFor(name: string) {
	return screen.getByRole("progressbar", { name: `Progreso de ${name}` });
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	server.use(http.get(apiUrl(ACCOUNTS_ENDPOINT), () => accountsResponse()));
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("GoalsView (S1, S3, S5, S7)", () => {
	test("muestra encabezado, subtítulo, resumen, tarjetas y acciones", async () => {
		setupGoals([GOAL_FIXTURE, COMPLETED_GOAL]);

		renderWithProviders(<GoalsView />);

		expect(
			screen.getByRole("heading", { level: 2, name: "Metas de ahorro" }),
		).toBeVisible();
		expect(
			await screen.findByText("2 metas · 1 en curso · 1 cumplida"),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Registrar aporte" }),
		).toBeVisible();
		expect(screen.getByRole("button", { name: "Nueva meta" })).toBeVisible();

		const summary = screen.getByRole("region", {
			name: "Resumen de metas de ahorro",
		});
		expect(within(summary).getByText("Ahorro acumulado")).toBeVisible();
		expect(within(summary).getByText("$8.000.000")).toBeVisible();

		expect(progressFor("Viaje a Japón")).toBeVisible();
		expect(progressFor("Curso de inglés")).toBeVisible();
	});

	test("Aportar abre el diálogo Registrar aporte para la meta", async () => {
		setupGoals([GOAL_FIXTURE]);
		const user = userEvent.setup();

		renderWithProviders(<GoalsView />);

		const card = (
			await screen.findByRole("progressbar", {
				name: "Progreso de Viaje a Japón",
			})
		).closest("article");
		expect(card).not.toBeNull();

		await user.click(
			within(card as HTMLElement).getByRole("button", { name: "Aportar" }),
		);

		expect(
			await screen.findByRole("heading", { name: "Registrar aporte" }),
		).toBeVisible();
	});

	test("Ver aportes muestra el historial de aportes de la meta seleccionada", async () => {
		setupGoals([GOAL_FIXTURE]);
		server.use(
			http.get(apiUrl(CONTRIBUTIONS_ENDPOINT), () =>
				HttpResponse.json({
					status: "success",
					data: { items: [] },
					message: "Aportes obtenidos correctamente",
				}),
			),
		);
		const user = userEvent.setup();

		renderWithProviders(<GoalsView />);

		const card = (
			await screen.findByRole("progressbar", {
				name: "Progreso de Viaje a Japón",
			})
		).closest("article");
		expect(card).not.toBeNull();
		await user.click(
			within(card as HTMLElement).getByRole("button", { name: "Ver aportes" }),
		);

		expect(
			await screen.findByRole("heading", {
				name: `Historial de aportes · ${GOAL_FIXTURE.name}`,
			}),
		).toBeVisible();
		expect(card).toHaveAttribute("aria-current", "true");
		expect(
			await screen.findByText("Esta meta aún no tiene aportes registrados."),
		).toBeVisible();
	});

	test("la búsqueda filtra las metas por nombre", async () => {
		setupGoals([GOAL_FIXTURE, COMPLETED_GOAL]);
		const user = userEvent.setup();

		renderWithProviders(<GoalsView />);

		expect(
			await screen.findByText("2 metas · 1 en curso · 1 cumplida"),
		).toBeVisible();
		expect(progressFor("Viaje a Japón")).toBeVisible();
		expect(progressFor("Curso de inglés")).toBeVisible();

		await user.type(screen.getByLabelText("Buscar aportes"), "inglés");

		await waitFor(() =>
			expect(
				screen.queryByRole("progressbar", {
					name: "Progreso de Viaje a Japón",
				}),
			).toBeNull(),
		);
		expect(progressFor("Curso de inglés")).toBeVisible();
	});

	test("muestra carga, error mapeado con Reintentar que vuelve a consultar", async () => {
		let attempts = 0;
		server.use(
			http.get(apiUrl(GOALS_ENDPOINT), async () => {
				attempts += 1;
				await delay(20);

				if (attempts === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "No pudimos cargar las metas de ahorro.",
							errors: { code: "INTERNAL_ERROR", fields: null },
						},
						{ status: 500 },
					);
				}

				return goalsResponse([GOAL_FIXTURE]);
			}),
		);
		const user = userEvent.setup();

		renderWithProviders(<GoalsView />);

		expect(screen.getByText("Cargando metas de ahorro…")).toBeVisible();
		expect(
			await screen.findByText("No pudimos cargar las metas de ahorro."),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByRole("progressbar")).toBeVisible();
		expect(progressFor("Viaje a Japón")).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("muestra el estado vacío y abre el alta de meta", async () => {
		setupGoals([]);
		const user = userEvent.setup();

		renderWithProviders(<GoalsView />);

		expect(
			await screen.findByText(
				"Aún no tienes metas de ahorro. Crea tu primera meta para empezar a ahorrar.",
			),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Crear meta" }));

		expect(
			await screen.findByRole("heading", { name: "Nueva meta" }),
		).toBeVisible();
	});
});
