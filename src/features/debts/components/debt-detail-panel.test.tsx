// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { QueryClient } from "@tanstack/react-query";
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
import { DEBT_FIXTURE, DEBT_PAYMENT_FIXTURE } from "../utils/test-fixtures";
import type {
	DebtPaymentView,
	RegisterDebtPaymentPayload,
} from "../utils/types";
import { DebtDetailPanel } from "./debt-detail-panel";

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

function accountsResponse() {
	return HttpResponse.json({
		status: "success",
		data: {
			items: [ACCOUNT_SAVINGS],
			pagination: { total: 1, limit: 100, offset: 0 },
		},
		message: "Cuentas obtenidas correctamente",
	});
}

function paymentsResponse(items: DebtPaymentView[] = []) {
	return HttpResponse.json({
		status: "success",
		data: { items },
		message: "Pagos obtenidos correctamente",
	});
}

function setupHistory(items?: DebtPaymentView[]) {
	server.use(
		http.get(apiUrl(`${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}/payments`), () =>
			paymentsResponse(items),
		),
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

async function selectOption(
	user: ReturnType<typeof userEvent.setup>,
	buttonName: RegExp,
	optionName: string,
): Promise<void> {
	await user.click(screen.getByRole("button", { name: buttonName }));
	await user.click(await screen.findByRole("option", { name: optionName }));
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

describe("DebtDetailPanel (S2, S6, S9, S11)", () => {
	test("muestra el resumen de la deuda y monta el historial", async () => {
		setupHistory();

		renderWithProviders(<DebtDetailPanel debt={DEBT_FIXTURE} />);

		expect(
			screen.getByRole("heading", {
				name: "Detalle del Crédito libre inversión",
			}),
		).toBeVisible();
		expect(screen.getByText("Bancolombia")).toBeVisible();
		expect(screen.getByText("Saldo de capital")).toBeVisible();
		expect(screen.getByText("$4.500.000")).toBeVisible();
		expect(screen.getByText("Cuota mensual")).toBeVisible();
		expect(screen.getByText("$250.000")).toBeVisible();
		expect(screen.getByText("Próximo pago")).toBeVisible();
		expect(screen.getByText("1 mar 2026")).toBeVisible();
		expect(screen.getByText("Capital inicial")).toBeVisible();
		expect(screen.getByText("$5.000.000")).toBeVisible();
		expect(screen.getByText("Tasa")).toBeVisible();
		expect(screen.getByText("19,4 %")).toBeVisible();
		expect(screen.getByText("avance del plan")).toBeVisible();
		expect(screen.getByText("2 de 36 cuotas")).toBeVisible();
		expect(
			await screen.findByRole("heading", { name: "Historial de pagos" }),
		).toBeVisible();
	});

	test("abre el diálogo Registrar pago al pulsar el botón", async () => {
		setupHistory();

		const user = userEvent.setup();
		renderWithProviders(<DebtDetailPanel debt={DEBT_FIXTURE} />);

		await user.click(screen.getByRole("button", { name: "Registrar pago" }));

		const dialog = await screen.findByRole("dialog", {
			name: "Registrar pago",
		});
		expect(dialog).toBeVisible();
		expect(within(dialog).getByText("Cuenta de origen")).toBeVisible();
		expect(within(dialog).getByLabelText("Fecha del pago")).toBeVisible();
		expect(within(dialog).getByLabelText("Capital")).toBeVisible();
	});

	test("llama a onChanged después de guardar un pago", async () => {
		setupHistory();
		const bodies: RegisterDebtPaymentPayload[] = [];
		server.use(
			http.post(
				apiUrl(`${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}/payments`),
				async ({ request }) => {
					bodies.push((await request.json()) as RegisterDebtPaymentPayload);
					return HttpResponse.json(
						{
							status: "success",
							data: DEBT_PAYMENT_FIXTURE,
							message: "Pago registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);
		const onChanged = vi.fn();
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DebtDetailPanel debt={DEBT_FIXTURE} onChanged={onChanged} />,
		);

		await user.click(screen.getByRole("button", { name: "Registrar pago" }));
		const dialog = await screen.findByRole("dialog", {
			name: "Registrar pago",
		});
		await waitForAccounts(queryClient);

		await selectOption(user, /Cuenta de origen/, "Ahorro principal");
		const dateInput = within(dialog).getByLabelText("Fecha del pago");
		await user.clear(dateInput);
		await user.type(dateInput, "2026-03-01");
		await user.type(within(dialog).getByLabelText("Capital"), "200.000");
		await user.click(
			within(dialog).getByRole("button", { name: "Registrar pago" }),
		);

		await waitFor(() => expect(bodies).toHaveLength(1));
		await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
		expect(
			await screen.findByText("Pago registrado correctamente"),
		).toBeVisible();
	});
});
