import { useState } from "react";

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
import { accountsListQueryKey } from "@/src/features/accounts/hooks/use-accounts";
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

import { GOALS_ENDPOINT } from "../services/goal-service";
import { GOAL_FALLBACK_MESSAGE } from "../utils/goal-api-errors";
import { GOAL_FIXTURE, GOAL_WITHDRAWAL_FIXTURE } from "../utils/test-fixtures";
import type { CreateGoalWithdrawalPayload } from "../utils/types";
import {
	GoalWithdrawalDialog,
	WITHDRAWAL_PENDING_KEY_TTL_MS,
} from "./goal-withdrawal-dialog";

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

const ACCOUNT_LIABILITY: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_liab",
	ledgerAccountId: "led_liab",
	name: "Tarjeta de crédito",
	type: "CREDIT_CARD",
	nature: "LIABILITY",
};

const ACCOUNT_INACTIVE: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_old",
	ledgerAccountId: "led_old",
	name: "Cuenta vieja",
	isActive: false,
};

const ACCOUNTS = [ACCOUNT_SAVINGS, ACCOUNT_LIABILITY, ACCOUNT_INACTIVE];

const WITHDRAWALS_ENDPOINT = `${GOALS_ENDPOINT}/${GOAL_FIXTURE.id}/withdrawals`;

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

function withdrawalResponse() {
	return HttpResponse.json(
		{
			status: "success",
			data: GOAL_WITHDRAWAL_FIXTURE,
			message: "Retiro registrado correctamente",
		},
		{ status: 201 },
	);
}

async function waitForAccounts(queryClient: QueryClient): Promise<void> {
	await waitFor(() =>
		expect(
			queryClient.getQueryData(
				accountsListQueryKey({ includeInactive: false, limit: 100 }),
			),
		).toBeTruthy(),
	);
}

async function fillField(
	user: ReturnType<typeof userEvent.setup>,
	label: string,
	value: string,
): Promise<void> {
	const input = screen.getByLabelText(label);
	await user.clear(input);
	if (value) {
		await user.type(input, value);
	}
}

function pendingStoredKeys(): string[] {
	return Object.values(window.sessionStorage).map(
		(raw) => (JSON.parse(raw) as { key: string }).key,
	);
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	window.sessionStorage.clear();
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

describe("GoalWithdrawalDialog (S4, S5, S7)", () => {
	test("valida en cliente monto mayor que cero y máximo acumulado", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(WITHDRAWALS_ENDPOINT), () => {
				attempts += 1;
				return withdrawalResponse();
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<GoalWithdrawalDialog
				goal={GOAL_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);

		expect(
			screen.getByText(
				"Retirar un aporte revierte la asignación en el movimiento correspondiente; el acumulado de la meta se reduce.",
			),
		).toBeVisible();

		await fillField(user, "Monto del retiro", "0");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));
		expect(
			await screen.findByText(
				"El monto del retiro debe ser un número entero mayor que cero.",
			),
		).toBeVisible();

		await fillField(user, "Monto del retiro", "3.000.001");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));
		expect(
			await screen.findByText(
				"El retiro no puede superar el monto acumulado de la meta.",
			),
		).toBeVisible();
		expect(screen.getByLabelText("Monto del retiro")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(attempts).toBe(0);
	});

	test("envía el cuerpo exacto con cuenta destino opcional, avisa éxito y cierra", async () => {
		const bodies: CreateGoalWithdrawalPayload[] = [];
		server.use(
			http.post(apiUrl(WITHDRAWALS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalWithdrawalPayload);
				return withdrawalResponse();
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalWithdrawalDialog
				goal={GOAL_FIXTURE}
				open
				onOpenChange={onOpenChange}
				onSaved={onSaved}
			/>,
		);
		await waitForAccounts(queryClient);

		await user.click(screen.getByRole("button", { name: /Cuenta destino/ }));
		await user.click(
			await screen.findByRole("option", {
				name: /Banco · Ahorros · \$8\.940\.000/,
			}),
		);
		await fillField(user, "Monto del retiro", "200.000");
		await fillField(user, "Fecha", "2026-04-01");
		await fillField(user, "Notas", "Retiro parcial");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));

		await waitFor(() => expect(bodies).toHaveLength(1));
		expect(bodies[0]).toEqual({
			amount: 200000,
			occurredAt: "2026-04-01T05:00:00.000Z",
			destinationAccountId: "acc_1",
			notes: "Retiro parcial",
			idempotencyKey: expect.any(String),
		});
		expect(
			await screen.findByText("Retiro registrado correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("omite la cuenta destino cuando no se elige", async () => {
		const bodies: CreateGoalWithdrawalPayload[] = [];
		server.use(
			http.post(apiUrl(WITHDRAWALS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalWithdrawalPayload);
				return withdrawalResponse();
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<GoalWithdrawalDialog
				goal={GOAL_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);

		await fillField(user, "Monto del retiro", "200.000");
		await fillField(user, "Fecha", "2026-04-01");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));

		await waitFor(() => expect(bodies).toHaveLength(1));
		expect(bodies[0]).toEqual({
			amount: 200000,
			occurredAt: "2026-04-01T05:00:00.000Z",
			idempotencyKey: expect.any(String),
		});
	});

	test("muestra GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED mapeado en Monto sin cerrar", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(WITHDRAWALS_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: {
							code: "GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED",
							fields: null,
						},
					},
					{ status: 409 },
				);
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();
		renderWithProviders(
			<GoalWithdrawalDialog
				goal={GOAL_FIXTURE}
				open
				onOpenChange={onOpenChange}
				onSaved={onSaved}
			/>,
		);

		await fillField(user, "Monto del retiro", "200.000");
		await fillField(user, "Fecha", "2026-04-01");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));

		expect(
			await screen.findByText(
				"El retiro no puede superar el monto acumulado de la meta.",
			),
		).toBeVisible();
		expect(screen.getByLabelText("Monto del retiro")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(onSaved).not.toHaveBeenCalled();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		expect(attempts).toBe(1);
	});

	test("ata la clave pendiente al payload y la persiste en sessionStorage", async () => {
		const bodies: CreateGoalWithdrawalPayload[] = [];
		server.use(
			http.post(apiUrl(WITHDRAWALS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalWithdrawalPayload);
				return bodies.length === 1
					? HttpResponse.json(null, { status: 500 })
					: withdrawalResponse();
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<GoalWithdrawalDialog
				goal={GOAL_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);

		await fillField(user, "Monto del retiro", "200.000");
		await fillField(user, "Fecha", "2026-04-01");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));
		await screen.findByText(GOAL_FALLBACK_MESSAGE);
		expect(pendingStoredKeys()).toContain(bodies[0].idempotencyKey);
		await fillField(user, "Monto del retiro", "250.000");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));
		await waitFor(() => expect(bodies).toHaveLength(2));
		expect(bodies[1].amount).toBe(250000);
		expect(bodies[1].idempotencyKey).not.toBe(bodies[0].idempotencyKey);
		expect(pendingStoredKeys()).toContain(bodies[0].idempotencyKey);
		expect(pendingStoredKeys()).not.toContain(bodies[1].idempotencyKey);
	});

	test("reutiliza la clave pendiente para el mismo payload aunque pase el tiempo", async () => {
		const bodies: CreateGoalWithdrawalPayload[] = [];
		let now = 1_700_000_000_000;
		const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => now);
		server.use(
			http.post(apiUrl(WITHDRAWALS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalWithdrawalPayload);
				return HttpResponse.json(null, { status: 500 });
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<GoalWithdrawalDialog
				goal={GOAL_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);

		await fillField(user, "Monto del retiro", "200.000");
		await fillField(user, "Fecha", "2026-04-01");
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));
		await screen.findByText(GOAL_FALLBACK_MESSAGE);

		now += WITHDRAWAL_PENDING_KEY_TTL_MS + 1;
		await user.click(screen.getByRole("button", { name: "Registrar retiro" }));
		await waitFor(() => expect(bodies).toHaveLength(2));
		expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
		nowSpy.mockRestore();
	});

	test("KAN-295: al cerrar no queda ninguna capa montada y la página sigue usable", async () => {
		const outsideClick = vi.fn();

		function Harness() {
			const [open, setOpen] = useState(true);

			return (
				<>
					<button type="button" onClick={outsideClick}>
						Ir a otra sección
					</button>
					<GoalWithdrawalDialog
						goal={GOAL_FIXTURE}
						open={open}
						onOpenChange={setOpen}
					/>
				</>
			);
		}

		const user = userEvent.setup();
		renderWithProviders(<Harness />);

		expect(
			screen.getByRole("heading", { name: "Registrar retiro" }),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("heading", { name: "Registrar retiro" }),
			).toBeNull(),
		);
		await waitFor(() => {
			expect(
				document.body.querySelector('[data-slot="modal-backdrop"]'),
			).toBeNull();
			expect(document.body.querySelector('[data-exiting="true"]')).toBeNull();
		});

		await user.click(screen.getByRole("button", { name: "Ir a otra sección" }));
		expect(outsideClick).toHaveBeenCalledTimes(1);
	});
});
