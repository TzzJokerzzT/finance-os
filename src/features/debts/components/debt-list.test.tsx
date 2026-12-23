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

import { DEBTS_ENDPOINT } from "../services/debt-service";
import { DEBT_FIXTURE } from "../utils/test-fixtures";
import type { DebtView, UpdateDebtPayload } from "../utils/types";
import { DebtList } from "./debt-list";

function debt(overrides: Partial<DebtView>): DebtView {
	return { ...DEBT_FIXTURE, ...overrides };
}

function success<T>(data: T, message = "Ok") {
	return HttpResponse.json({ status: "success", data, message });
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

describe("DebtList (S1, S5, S9)", () => {
	test("ordena las deudas activas por vencimiento y muestra acreedor, capital, tasa y próxima cuota", () => {
		const debts: DebtView[] = [
			debt({
				id: "debt_paid",
				name: "Deuda pagada",
				status: "PAID_OFF",
				nextDueDate: "2026-01-01T00:00:00.000Z",
			}),
			debt({
				id: "debt_late",
				name: "Deuda tardía",
				creditor: "Davivienda",
				status: "ACTIVE",
				nextDueDate: "2026-06-01T00:00:00.000Z",
			}),
			debt({
				id: "debt_early",
				name: "Crédito libre inversión",
				creditor: "Bancolombia",
				status: "ACTIVE",
				remainingPrincipal: 4500000,
				annualRatePercent: 19.4,
				installmentAmount: 250000,
				paidInstallments: 2,
				totalInstallments: 36,
				nextDueDate: "2026-02-01T00:00:00.000Z",
			}),
			debt({
				id: "debt_cancelled",
				name: "Deuda cancelada",
				status: "CANCELLED",
				nextDueDate: "2026-01-15T00:00:00.000Z",
			}),
		];

		renderWithProviders(
			<DebtList
				debts={debts}
				onSelect={() => undefined}
				onEdit={() => undefined}
			/>,
		);

		const list = screen.getByRole("list", { name: "Listado de deudas" });
		const items = within(list).getAllByRole("listitem");
		expect(items).toHaveLength(4);
		expect(items[0]).toHaveTextContent("Crédito libre inversión");
		expect(items[1]).toHaveTextContent("Deuda tardía");
		expect(items[2]).toHaveTextContent("Deuda pagada");
		expect(items[3]).toHaveTextContent("Deuda cancelada");

		const first = within(items[0] as HTMLElement);
		expect(first.getByText("Bancolombia")).toBeVisible();
		expect(first.getByText("Préstamo personal")).toBeVisible();
		expect(first.getByText("Capital pendiente")).toBeVisible();
		expect(first.getByText("$4.500.000")).toBeVisible();
		expect(first.getByText("tasa")).toBeVisible();
		expect(first.getByText("19,4 %")).toBeVisible();
		expect(first.getByText("Próxima cuota")).toBeVisible();
		expect(first.getByText("$250.000")).toBeVisible();
		expect(first.getByText("Próximo pago")).toBeVisible();
		expect(first.getByText("1 feb 2026")).toBeVisible();
		expect(first.getByText("avance del plan")).toBeVisible();
		expect(first.getByText("2 de 36 cuotas")).toBeVisible();
		expect(first.getByText("Activa")).toBeVisible();
	});

	test("Cancelar envía PATCH con estado CANCELLED", async () => {
		const patches: Array<{ path: string; body: unknown }> = [];
		server.use(
			http.patch(
				apiUrl(`${DEBTS_ENDPOINT}/:id`),
				async ({ request, params }) => {
					patches.push({
						path: new URL(request.url).pathname,
						body: await request.json(),
					});
					return success({
						...DEBT_FIXTURE,
						id: String(params.id),
						status: "CANCELLED",
					});
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(
			<DebtList
				debts={[DEBT_FIXTURE]}
				onSelect={() => undefined}
				onEdit={() => undefined}
			/>,
		);

		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() =>
			expect(patches).toEqual([
				{
					path: `${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}`,
					body: { status: "CANCELLED" } satisfies UpdateDebtPayload,
				},
			]),
		);
		expect(
			await screen.findByText("Deuda cancelada correctamente"),
		).toBeVisible();
	});

	test("Reactivar envía PATCH con estado ACTIVE", async () => {
		const patches: Array<{ path: string; body: unknown }> = [];
		server.use(
			http.patch(
				apiUrl(`${DEBTS_ENDPOINT}/:id`),
				async ({ request, params }) => {
					patches.push({
						path: new URL(request.url).pathname,
						body: await request.json(),
					});
					return success({
						...DEBT_FIXTURE,
						id: String(params.id),
						status: "ACTIVE",
					});
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(
			<DebtList
				debts={[{ ...DEBT_FIXTURE, status: "CANCELLED" }]}
				onSelect={() => undefined}
				onEdit={() => undefined}
			/>,
		);

		await user.click(screen.getByRole("button", { name: "Reactivar" }));

		await waitFor(() =>
			expect(patches).toEqual([
				{
					path: `${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}`,
					body: { status: "ACTIVE" } satisfies UpdateDebtPayload,
				},
			]),
		);
		expect(
			await screen.findByText("Deuda reactivada correctamente"),
		).toBeVisible();
	});
});
