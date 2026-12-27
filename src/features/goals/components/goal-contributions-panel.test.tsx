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
import { TRANSACTIONS_ENDPOINT } from "@/src/features/movements/services/transaction-service";
import { TRANSACTION_FIXTURE as MOVEMENT_TRANSACTION_FIXTURE } from "@/src/features/movements/utils/test-fixtures";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { GOALS_ENDPOINT } from "../services/goal-service";
import {
	GOAL_CONTRIBUTION_FIXTURE,
	GOAL_FIXTURE,
	GOAL_WITHDRAWAL_FIXTURE,
} from "../utils/test-fixtures";
import type { GoalContributionView } from "../utils/types";
import { GoalContributionsPanel } from "./goal-contributions-panel";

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

const CONTRIBUTIONS_ENDPOINT = `${GOALS_ENDPOINT}/${GOAL_FIXTURE.id}/contributions`;
const HEADER = `Historial de aportes · ${GOAL_FIXTURE.name}`;
const EMPTY_COPY = "Esta meta aún no tiene aportes registrados.";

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

function listResponse(items: GoalContributionView[]) {
	return HttpResponse.json({
		status: "success",
		data: { items },
		message: "Aportes obtenidos correctamente",
	});
}

function transactionResponse(
	id: string,
	accountId: string,
	destinationAccountId: string | null,
) {
	return HttpResponse.json({
		status: "success",
		data: {
			...MOVEMENT_TRANSACTION_FIXTURE,
			id,
			accountId,
			destinationAccountId,
		},
		message: "Movimiento obtenido correctamente",
	});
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

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	server.use(
		http.get(apiUrl(ACCOUNTS_ENDPOINT), () => accountsResponse()),
		http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/:id`), ({ params }) =>
			transactionResponse(String(params.id), "acc_1", null),
		),
	);
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("GoalContributionsPanel (S2, S4, S5, S7)", () => {
	test("muestra encabezado, ayuda, conteo y filas con origen, movimiento y monto firmado", async () => {
		server.use(
			http.get(apiUrl(CONTRIBUTIONS_ENDPOINT), () =>
				listResponse([GOAL_CONTRIBUTION_FIXTURE, GOAL_WITHDRAWAL_FIXTURE]),
			),
		);

		renderWithProviders(<GoalContributionsPanel goal={GOAL_FIXTURE} />);

		expect(screen.getByText("Cargando aportes…")).toBeVisible();
		expect(await screen.findByRole("heading", { name: HEADER })).toBeVisible();
		expect(
			screen.getByText("Cada aporte es una transferencia real entre cuentas"),
		).toBeVisible();

		const table = await screen.findByRole("table");
		expect(screen.getByText("2 aportes")).toBeVisible();
		for (const header of [
			"Fecha",
			"Cuenta origen",
			"Cuenta destino",
			"Movimiento",
			"Monto aportado",
		]) {
			expect(
				within(table).getByRole("columnheader", { name: header }),
			).toBeVisible();
		}

		const rows = within(table).getAllByRole("row");
		expect(rows).toHaveLength(3);

		const firstRow = within(rows[1]);
		expect(firstRow.getByText("1 mar 2026")).toBeVisible();
		await waitFor(() => expect(firstRow.getByText("Ahorros")).toBeVisible());
		expect(firstRow.getByText("Aporte")).toBeVisible();
		expect(firstRow.getByText("tx_1")).toBeVisible();
		expect(firstRow.getByText("+$500.000")).toBeVisible();

		const secondRow = within(rows[2]);
		expect(secondRow.getByText("1 abr 2026")).toBeVisible();
		expect(secondRow.getByText("Retiro")).toBeVisible();
		expect(secondRow.getByText("tx_2")).toBeVisible();
		expect(secondRow.getByText("−$200.000")).toBeVisible();
	});

	test("abre el diálogo de retiro desde el botón Registrar retiro", async () => {
		server.use(
			http.get(apiUrl(CONTRIBUTIONS_ENDPOINT), () =>
				listResponse([GOAL_CONTRIBUTION_FIXTURE]),
			),
		);
		const user = userEvent.setup();
		renderWithProviders(<GoalContributionsPanel goal={GOAL_FIXTURE} />);

		await screen.findByRole("table");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));

		expect(
			await screen.findByRole("heading", { name: "Registrar retiro" }),
		).toBeVisible();
		expect(screen.getByLabelText("Monto del retiro")).toBeVisible();
	});

	test("muestra el estado vacío del diseño", async () => {
		server.use(
			http.get(apiUrl(CONTRIBUTIONS_ENDPOINT), () => listResponse([])),
		);

		renderWithProviders(<GoalContributionsPanel goal={GOAL_FIXTURE} />);

		expect(await screen.findByText(EMPTY_COPY)).toBeVisible();
		expect(screen.getByText("0 aportes")).toBeVisible();
		expect(screen.queryByRole("table")).toBeNull();
	});

	test("muestra el error, reintenta y presenta los aportes al recuperarse", async () => {
		let attempts = 0;
		server.use(
			http.get(apiUrl(CONTRIBUTIONS_ENDPOINT), () => {
				attempts += 1;
				return attempts === 1
					? errorResponse("No pudimos cargar el historial de aportes.")
					: listResponse([GOAL_CONTRIBUTION_FIXTURE]);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<GoalContributionsPanel goal={GOAL_FIXTURE} />);

		expect(
			await screen.findByText("No pudimos cargar el historial de aportes."),
		).toBeVisible();
		expect(screen.getByText("0 aportes")).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText("1 mar 2026")).toBeVisible();
		expect(screen.getByText("1 aporte")).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("KAN-327: muestra la cuenta de origen real del aporte y el destino del retiro", async () => {
		const accounts = [
			{ ...ACCOUNT_SAVINGS, id: "acc_goal", name: "Ahorro QA" },
			{ ...ACCOUNT_SAVINGS, id: "acc_source", name: "Origen QA" },
			{ ...ACCOUNT_SAVINGS, id: "acc_dest", name: "Destino QA" },
		];

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () =>
				HttpResponse.json({
					status: "success",
					data: {
						items: accounts,
						pagination: { total: accounts.length, limit: 100, offset: 0 },
					},
					message: "Cuentas obtenidas correctamente",
				}),
			),
			http.get(apiUrl(CONTRIBUTIONS_ENDPOINT), () =>
				listResponse([
					{
						...GOAL_CONTRIBUTION_FIXTURE,
						id: "contrib_real",
						transactionId: "tx_transfer",
						accountId: "acc_goal",
						amount: 300000,
					},
					{
						...GOAL_WITHDRAWAL_FIXTURE,
						id: "withdraw_real",
						transactionId: "tx_withdrawal",
						accountId: "acc_goal",
						amount: 100000,
					},
				]),
			),
			http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/tx_transfer`), () =>
				transactionResponse("tx_transfer", "acc_source", "acc_goal"),
			),
			http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/tx_withdrawal`), () =>
				transactionResponse("tx_withdrawal", "acc_goal", "acc_dest"),
			),
		);

		renderWithProviders(
			<GoalContributionsPanel
				goal={{ ...GOAL_FIXTURE, accountId: "acc_goal" }}
			/>,
		);

		await screen.findByRole("table");
		await waitFor(() => {
			const rows = within(screen.getByRole("table")).getAllByRole("row");

			expect(within(rows[1]).getAllByRole("cell")[1]).toHaveTextContent(
				"Origen QA",
			);
			expect(within(rows[1]).getAllByRole("cell")[2]).toHaveTextContent(
				"Ahorro QA",
			);
			expect(within(rows[2]).getAllByRole("cell")[1]).toHaveTextContent(
				"Ahorro QA",
			);
			expect(within(rows[2]).getAllByRole("cell")[2]).toHaveTextContent(
				"Destino QA",
			);
		});
	});
});
