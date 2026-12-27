// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { useState } from "react";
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
import {
	GOAL_CONTRIBUTION_FIXTURE,
	GOAL_FIXTURE,
} from "../utils/test-fixtures";
import type {
	CreateGoalContributionPayload,
	SavingsGoalView,
} from "../utils/types";
import {
	CONTRIBUTION_PENDING_KEY_TTL_MS,
	GoalContributionDialog,
} from "./goal-contribution-dialog";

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

const ACCOUNT_CASH: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_2",
	ledgerAccountId: "led_2",
	name: "Efectivo",
	institution: "Caja",
	type: "CASH",
	currentBalance: 500000,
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

const ACCOUNTS = [
	ACCOUNT_SAVINGS,
	ACCOUNT_CASH,
	ACCOUNT_LIABILITY,
	ACCOUNT_INACTIVE,
];

const COMPLETED_GOAL: SavingsGoalView = {
	...GOAL_FIXTURE,
	id: "goal_done",
	name: "Fondo de emergencia",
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

function contributionResponse() {
	return HttpResponse.json(
		{
			status: "success",
			data: GOAL_CONTRIBUTION_FIXTURE,
			message: "Aporte registrado correctamente",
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

async function selectSourceAccount(
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
	await user.click(screen.getByRole("button", { name: /Cuenta origen/ }));
	await user.click(
		await screen.findByRole("option", {
			name: /Banco · Ahorros · \$8\.940\.000/,
		}),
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

async function fillValidContribution(
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
	await selectSourceAccount(user);
	await fillField(user, "Fecha", "2026-03-01");
	await fillField(user, "Monto del aporte", "500.000");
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

describe("GoalContributionDialog (S2, S4, S5, S7)", () => {
	test("envía el cuerpo exacto del contrato, avisa éxito y cierra", async () => {
		const bodies: CreateGoalContributionPayload[] = [];
		server.use(
			http.post(apiUrl(CONTRIBUTIONS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalContributionPayload);
				return contributionResponse();
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalContributionDialog
				open
				onOpenChange={onOpenChange}
				goals={[GOAL_FIXTURE]}
				defaultGoalId={GOAL_FIXTURE.id}
				onSaved={onSaved}
			/>,
		);
		await waitForAccounts(queryClient);

		expect(
			screen.getByText(
				"El aporte se registra como transferencia desde la cuenta origen hacia la cuenta de la meta. No se cuenta dos veces.",
			),
		).toBeVisible();

		await fillValidContribution(user);
		await fillField(user, "Notas", "Aporte marzo");
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));

		await waitFor(() => expect(bodies).toHaveLength(1));
		expect(bodies[0]).toEqual({
			sourceAccountId: "acc_1",
			amount: 500000,
			occurredAt: "2026-03-01T05:00:00.000Z",
			notes: "Aporte marzo",
			idempotencyKey: expect.any(String),
		});
		expect(
			await screen.findByText("Aporte registrado correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("bloquea el envío cuando el monto es cero", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(CONTRIBUTIONS_ENDPOINT), () => {
				attempts += 1;
				return contributionResponse();
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalContributionDialog
				open
				onOpenChange={() => undefined}
				goals={[GOAL_FIXTURE]}
				defaultGoalId={GOAL_FIXTURE.id}
			/>,
		);
		await waitForAccounts(queryClient);

		await selectSourceAccount(user);
		await fillField(user, "Fecha", "2026-03-01");
		await fillField(user, "Monto del aporte", "0");
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));

		expect(
			await screen.findByText(
				"El monto del aporte debe ser un número entero mayor que cero.",
			),
		).toBeVisible();
		expect(attempts).toBe(0);
	});

	test("solo permite elegir metas activas y cuentas ASSET activas", async () => {
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalContributionDialog
				open
				onOpenChange={() => undefined}
				goals={[GOAL_FIXTURE, COMPLETED_GOAL]}
				defaultGoalId={GOAL_FIXTURE.id}
			/>,
		);
		await waitForAccounts(queryClient);

		await user.click(screen.getByRole("button", { name: /Meta/ }));
		expect(
			await screen.findByRole("option", { name: "Viaje a Japón" }),
		).toBeVisible();
		expect(
			screen.queryByRole("option", { name: "Fondo de emergencia" }),
		).toBeNull();

		await user.keyboard("{Escape}");
		await user.click(screen.getByRole("button", { name: /Cuenta origen/ }));
		expect(
			await screen.findByRole("option", {
				name: /Banco · Ahorros · \$8\.940\.000/,
			}),
		).toBeVisible();
		expect(
			screen.queryByRole("option", { name: /Tarjeta de crédito/ }),
		).toBeNull();
		expect(screen.queryByRole("option", { name: /Cuenta vieja/ })).toBeNull();
	});

	test("muestra GOAL_ALLOCATION_EXCEEDS_AVAILABLE mapeado en Monto sin cerrar", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(CONTRIBUTIONS_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "GOAL_ALLOCATION_EXCEEDS_AVAILABLE", fields: null },
					},
					{ status: 409 },
				);
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalContributionDialog
				open
				onOpenChange={onOpenChange}
				goals={[GOAL_FIXTURE]}
				defaultGoalId={GOAL_FIXTURE.id}
				onSaved={onSaved}
			/>,
		);
		await waitForAccounts(queryClient);

		await fillValidContribution(user);
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));

		expect(
			await screen.findByText(
				"El aporte supera el dinero disponible en la cuenta de origen.",
			),
		).toBeVisible();
		expect(screen.getByLabelText("Monto del aporte")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(onSaved).not.toHaveBeenCalled();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		expect(attempts).toBe(1);
		expect(
			screen.getByRole("heading", { name: "Registrar aporte" }),
		).toBeVisible();
	});

	test("reintenta con la misma clave de idempotencia tras un error", async () => {
		const bodies: CreateGoalContributionPayload[] = [];
		let attempts = 0;
		server.use(
			http.post(apiUrl(CONTRIBUTIONS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalContributionPayload);
				attempts += 1;
				if (attempts === 1) {
					return HttpResponse.json(null, { status: 500 });
				}
				return contributionResponse();
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalContributionDialog
				open
				onOpenChange={() => undefined}
				goals={[GOAL_FIXTURE]}
				defaultGoalId={GOAL_FIXTURE.id}
			/>,
		);
		await waitForAccounts(queryClient);

		await fillValidContribution(user);
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));

		await waitFor(() => expect(attempts).toBe(1));
		expect(await screen.findByText(GOAL_FALLBACK_MESSAGE)).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));

		await waitFor(() => expect(bodies).toHaveLength(2));
		expect(bodies[0].idempotencyKey).toBeTruthy();
		expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
	});

	test("reabrir el diálogo tras un error reutiliza la misma clave de idempotencia", async () => {
		function ReopenHarness() {
			const [open, setOpen] = useState(true);

			return (
				<>
					<button type="button" onClick={() => setOpen(true)}>
						Abrir aporte
					</button>
					<GoalContributionDialog
						open={open}
						onOpenChange={setOpen}
						goals={[GOAL_FIXTURE]}
						defaultGoalId={GOAL_FIXTURE.id}
					/>
				</>
			);
		}

		const bodies: CreateGoalContributionPayload[] = [];
		let attempts = 0;
		server.use(
			http.post(apiUrl(CONTRIBUTIONS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalContributionPayload);
				attempts += 1;
				if (attempts === 1) {
					return HttpResponse.json(null, { status: 500 });
				}
				return contributionResponse();
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(<ReopenHarness />);
		await waitForAccounts(queryClient);

		await fillValidContribution(user);
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));

		await waitFor(() => expect(attempts).toBe(1));
		expect(await screen.findByText(GOAL_FALLBACK_MESSAGE)).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: "Registrar aporte" }),
			).toBeNull(),
		);
		await user.click(screen.getByRole("button", { name: "Abrir aporte" }));

		await fillValidContribution(user);
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));

		await waitFor(() => expect(bodies).toHaveLength(2));
		expect(bodies[0].idempotencyKey).toBeTruthy();
		expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
	});

	test("ata la clave pendiente al payload y la persiste en sessionStorage", async () => {
		const bodies: CreateGoalContributionPayload[] = [];
		server.use(
			http.post(apiUrl(CONTRIBUTIONS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalContributionPayload);
				return bodies.length === 1
					? HttpResponse.json(null, { status: 500 })
					: contributionResponse();
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalContributionDialog
				open
				onOpenChange={() => undefined}
				goals={[GOAL_FIXTURE]}
				defaultGoalId={GOAL_FIXTURE.id}
			/>,
		);
		await waitForAccounts(queryClient);

		await fillValidContribution(user);
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));
		await screen.findByText(GOAL_FALLBACK_MESSAGE);
		expect(pendingStoredKeys()).toContain(bodies[0].idempotencyKey);
		await fillField(user, "Monto del aporte", "600.000");
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));
		await waitFor(() => expect(bodies).toHaveLength(2));
		expect(bodies[1].amount).toBe(600000);
		expect(bodies[1].idempotencyKey).not.toBe(bodies[0].idempotencyKey);
		expect(pendingStoredKeys()).toContain(bodies[0].idempotencyKey);
		expect(pendingStoredKeys()).not.toContain(bodies[1].idempotencyKey);
	});

	test("reutiliza la clave pendiente para el mismo payload aunque pase el tiempo", async () => {
		const bodies: CreateGoalContributionPayload[] = [];
		let now = 1_700_000_000_000;
		const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => now);
		server.use(
			http.post(apiUrl(CONTRIBUTIONS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateGoalContributionPayload);
				return HttpResponse.json(null, { status: 500 });
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<GoalContributionDialog
				open
				onOpenChange={() => undefined}
				goals={[GOAL_FIXTURE]}
				defaultGoalId={GOAL_FIXTURE.id}
			/>,
		);
		await waitForAccounts(queryClient);

		await fillValidContribution(user);
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));
		await screen.findByText(GOAL_FALLBACK_MESSAGE);

		now += CONTRIBUTION_PENDING_KEY_TTL_MS + 1;
		await user.click(screen.getByRole("button", { name: "Registrar aporte" }));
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
					<GoalContributionDialog
						open={open}
						onOpenChange={setOpen}
						goals={[GOAL_FIXTURE]}
						defaultGoalId={GOAL_FIXTURE.id}
					/>
				</>
			);
		}

		const user = userEvent.setup();
		renderWithProviders(<Harness />);

		expect(
			screen.getByRole("heading", { name: "Registrar aporte" }),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("heading", { name: "Registrar aporte" }),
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
