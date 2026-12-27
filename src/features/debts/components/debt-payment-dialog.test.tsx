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

import { DEBTS_ENDPOINT } from "../services/debt-service";
import { DEBT_FALLBACK_MESSAGE } from "../utils/debt-api-errors";
import { DEBT_FIXTURE, DEBT_PAYMENT_FIXTURE } from "../utils/test-fixtures";
import type { RegisterDebtPaymentPayload } from "../utils/types";
import { DebtPaymentDialog } from "./debt-payment-dialog";

const ACCOUNT_SAVINGS: Account = {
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

const ACCOUNT_USD: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_usd",
	ledgerAccountId: "led_usd",
	name: "Dólares",
	currency: "USD",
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
	ACCOUNT_USD,
	ACCOUNT_LIABILITY,
	ACCOUNT_INACTIVE,
];

const DEBT_PAYMENTS_ENDPOINT = `${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}/payments`;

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

function paymentResponse() {
	return HttpResponse.json(
		{
			status: "success",
			data: DEBT_PAYMENT_FIXTURE,
			message: "Pago registrado correctamente",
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

async function selectAccount(
	user: ReturnType<typeof userEvent.setup>,
	optionName = "Ahorro principal",
): Promise<void> {
	await user.click(screen.getByRole("button", { name: /Cuenta de origen/ }));
	await user.click(await screen.findByRole("option", { name: optionName }));
}

async function fillDate(
	user: ReturnType<typeof userEvent.setup>,
	value: string,
): Promise<void> {
	const input = screen.getByLabelText("Fecha del pago");
	await user.clear(input);
	await user.type(input, value);
}

async function fillAmount(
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

async function fillValidAmounts(
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
	await fillAmount(user, "Capital", "200.000");
	await fillAmount(user, "Interés", "40.000");
	await fillAmount(user, "Seguro", "10.000");
	await fillAmount(user, "Comisiones", "5.000");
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

describe("DebtPaymentDialog (S2, S6, S9, S11)", () => {
	test("el total es la suma del desglose y se actualiza en vivo", async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<DebtPaymentDialog
				debt={DEBT_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);

		expect(
			screen.getByRole("heading", { name: "Registrar pago" }),
		).toBeVisible();
		expect(screen.getByLabelText("Total del pago")).toHaveTextContent("$0");

		await fillAmount(user, "Capital", "200.000");
		expect(screen.getByLabelText("Total del pago")).toHaveTextContent(
			"$200.000",
		);

		await fillAmount(user, "Interés", "40.000");
		await fillAmount(user, "Seguro", "10.000");
		await fillAmount(user, "Comisiones", "5.000");
		expect(screen.getByLabelText("Total del pago")).toHaveTextContent(
			"$255.000",
		);
	});

	test("solo ofrece cuentas ASSET activas de la moneda de la deuda", async () => {
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DebtPaymentDialog
				debt={DEBT_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);
		await waitForAccounts(queryClient);

		await user.click(screen.getByRole("button", { name: /Cuenta de origen/ }));

		expect(
			await screen.findByRole("option", { name: "Ahorro principal" }),
		).toBeVisible();
		expect(screen.queryByRole("option", { name: "Dólares" })).toBeNull();
		expect(
			screen.queryByRole("option", { name: "Tarjeta de crédito" }),
		).toBeNull();
		expect(screen.queryByRole("option", { name: "Cuenta vieja" })).toBeNull();
	});

	test("bloquea el envío cuando el desglose suma cero", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(DEBT_PAYMENTS_ENDPOINT), () => {
				attempts += 1;
				return paymentResponse();
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DebtPaymentDialog
				debt={DEBT_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);
		await waitForAccounts(queryClient);

		await selectAccount(user);
		await fillAmount(user, "Capital", "0");
		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

		expect(
			await screen.findByText(
				"El desglose del pago debe sumar un total mayor que cero.",
			),
		).toBeVisible();
		expect(attempts).toBe(0);
	});

	test("previsualiza el saldo después del pago y lo limita a cero", async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<DebtPaymentDialog
				debt={DEBT_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);

		expect(screen.getByLabelText("Saldo después del pago")).toHaveTextContent(
			"$4.500.000",
		);

		await fillAmount(user, "Capital", "200.000");
		expect(screen.getByLabelText("Saldo después del pago")).toHaveTextContent(
			"$4.300.000",
		);

		await fillAmount(user, "Capital", "9.000.000");
		expect(screen.getByLabelText("Saldo después del pago")).toHaveTextContent(
			"$0",
		);
	});

	test("envía el cuerpo exacto del contrato, avisa éxito y cierra", async () => {
		const bodies: RegisterDebtPaymentPayload[] = [];
		server.use(
			http.post(apiUrl(DEBT_PAYMENTS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as RegisterDebtPaymentPayload);
				return paymentResponse();
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DebtPaymentDialog
				debt={DEBT_FIXTURE}
				open
				onOpenChange={onOpenChange}
				onSaved={onSaved}
			/>,
		);
		await waitForAccounts(queryClient);

		expect(
			screen.getByText(
				"El capital reduce el saldo del crédito y no se registra como gasto; el interés y el seguro sí cuentan como gasto del mes.",
			),
		).toBeVisible();

		await selectAccount(user);
		await fillDate(user, "2026-03-01");
		await fillValidAmounts(user);
		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

		await waitFor(() => expect(bodies).toHaveLength(1));
		expect(bodies[0]).toEqual({
			sourceAccountId: "acc_1",
			principalAmount: 200000,
			interestAmount: 40000,
			insuranceAmount: 10000,
			feesAmount: 5000,
			occurredAt: "2026-03-01T05:00:00.000Z",
			idempotencyKey: expect.any(String),
		});
		expect(
			await screen.findByText("Pago registrado correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("muestra DEBT_PAYMENT_EXCEEDS_PRINCIPAL mapeado en Capital sin cerrar", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(DEBT_PAYMENTS_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "DEBT_PAYMENT_EXCEEDS_PRINCIPAL", fields: null },
					},
					{ status: 409 },
				);
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DebtPaymentDialog
				debt={DEBT_FIXTURE}
				open
				onOpenChange={onOpenChange}
				onSaved={onSaved}
			/>,
		);
		await waitForAccounts(queryClient);

		await selectAccount(user);
		await fillDate(user, "2026-03-01");
		await fillAmount(user, "Capital", "9.000.000");
		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

		expect(
			await screen.findByText(
				"El capital del pago no puede superar el saldo pendiente de la deuda.",
			),
		).toBeVisible();
		expect(screen.getByLabelText("Capital")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(onSaved).not.toHaveBeenCalled();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		expect(attempts).toBe(1);
		expect(
			screen.getByRole("heading", { name: "Registrar pago" }),
		).toBeVisible();
	});

	test("reintenta con la misma clave de idempotencia", async () => {
		const bodies: RegisterDebtPaymentPayload[] = [];
		let attempts = 0;
		server.use(
			http.post(apiUrl(DEBT_PAYMENTS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as RegisterDebtPaymentPayload);
				attempts += 1;
				if (attempts === 1) {
					return HttpResponse.json(null, { status: 500 });
				}
				return paymentResponse();
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DebtPaymentDialog
				debt={DEBT_FIXTURE}
				open
				onOpenChange={() => undefined}
			/>,
		);
		await waitForAccounts(queryClient);

		await selectAccount(user);
		await fillDate(user, "2026-03-01");
		await fillValidAmounts(user);
		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

		await waitFor(() => expect(attempts).toBe(1));
		expect(await screen.findByText(DEBT_FALLBACK_MESSAGE)).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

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
						Abrir pago
					</button>
					<DebtPaymentDialog
						debt={DEBT_FIXTURE}
						open={open}
						onOpenChange={setOpen}
					/>
				</>
			);
		}

		const bodies: RegisterDebtPaymentPayload[] = [];
		let attempts = 0;
		server.use(
			http.post(apiUrl(DEBT_PAYMENTS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as RegisterDebtPaymentPayload);
				attempts += 1;
				if (attempts === 1) {
					return HttpResponse.json(null, { status: 500 });
				}
				return paymentResponse();
			}),
		);
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(<ReopenHarness />);
		await waitForAccounts(queryClient);

		await selectAccount(user);
		await fillDate(user, "2026-03-01");
		await fillValidAmounts(user);
		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

		await waitFor(() => expect(attempts).toBe(1));
		expect(await screen.findByText(DEBT_FALLBACK_MESSAGE)).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: "Registrar pago" }),
			).toBeNull(),
		);
		await user.click(screen.getByRole("button", { name: "Abrir pago" }));

		await selectAccount(user);
		await fillDate(user, "2026-03-01");
		await fillValidAmounts(user);
		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

		await waitFor(() => expect(bodies).toHaveLength(2));
		expect(bodies[0].idempotencyKey).toBeTruthy();
		expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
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
					<DebtPaymentDialog
						debt={DEBT_FIXTURE}
						open={open}
						onOpenChange={setOpen}
					/>
				</>
			);
		}

		const user = userEvent.setup();
		renderWithProviders(<Harness />);

		expect(
			screen.getByRole("heading", { name: "Registrar pago" }),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("heading", { name: "Registrar pago" }),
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
