// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, within } from "@testing-library/react";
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
import { DEBT_PAYMENT_FIXTURE } from "../utils/test-fixtures";
import type { DebtPaymentView } from "../utils/types";
import { DebtPaymentHistory } from "./debt-payment-history";

const PAYMENT_WITH_INSTALLMENT = {
	...DEBT_PAYMENT_FIXTURE,
	id: "payment_1",
	installmentNumber: 3,
} as DebtPaymentView;

const SECOND_PAYMENT: DebtPaymentView = {
	...DEBT_PAYMENT_FIXTURE,
	id: "payment_2",
	occurredAt: "2026-04-01T00:00:00.000Z",
	totalAmount: 230000,
	principalAmount: 150000,
	interestAmount: 60000,
	insuranceAmount: 15000,
	feesAmount: 5000,
};

const EMPTY_COPY =
	"Este crédito todavía no tiene pagos registrados. Registra el primero para ver el avance del plan.";

function listResponse(items: DebtPaymentView[]) {
	return HttpResponse.json({
		status: "success",
		data: { items },
		message: "Pagos obtenidos correctamente",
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
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("DebtPaymentHistory", () => {
	test("muestra el historial con encabezado, conteo y columnas del diseño", async () => {
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`), () =>
				listResponse([PAYMENT_WITH_INSTALLMENT, SECOND_PAYMENT]),
			),
		);

		renderWithProviders(<DebtPaymentHistory debtId="debt_1" />);

		expect(screen.getByText("Cargando historial de pagos…")).toBeVisible();
		expect(
			await screen.findByRole("heading", { name: "Historial de pagos" }),
		).toBeVisible();

		const table = await screen.findByRole("table");
		expect(screen.getByText("2 pagos")).toBeVisible();
		for (const header of [
			"Fecha",
			"Cuota",
			"Capital",
			"Interés",
			"Seguro",
			"Comisiones",
			"Total",
		]) {
			expect(
				within(table).getByRole("columnheader", { name: header }),
			).toBeVisible();
		}

		const rows = within(table).getAllByRole("row");
		expect(rows).toHaveLength(3);

		const firstRow = within(rows[1]);
		expect(firstRow.getByText("1 mar 2026")).toBeVisible();
		expect(firstRow.getByText("3")).toBeVisible();
		expect(firstRow.getByText("$200.000")).toBeVisible();
		expect(firstRow.getByText("$40.000")).toBeVisible();
		expect(firstRow.getByText("$10.000")).toBeVisible();
		expect(firstRow.getByText("$0")).toBeVisible();
		expect(firstRow.getByText("$250.000")).toBeVisible();

		const secondRow = within(rows[2]);
		expect(secondRow.getByText("1 abr 2026")).toBeVisible();
		expect(secondRow.getByText("2")).toBeVisible();
		expect(secondRow.getByText("$150.000")).toBeVisible();
		expect(secondRow.getByText("$60.000")).toBeVisible();
		expect(secondRow.getByText("$15.000")).toBeVisible();
		expect(secondRow.getByText("$5.000")).toBeVisible();
		expect(secondRow.getByText("$230.000")).toBeVisible();
	});

	test("muestra el estado vacío del diseño", async () => {
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`), () =>
				listResponse([]),
			),
		);

		renderWithProviders(<DebtPaymentHistory debtId="debt_1" />);

		expect(await screen.findByText(EMPTY_COPY)).toBeVisible();
		expect(screen.getByText("0 pagos")).toBeVisible();
		expect(screen.queryByRole("table")).toBeNull();
	});

	test("muestra el error, reintenta y presenta los pagos al recuperarse", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/payments`), () => {
				attempts += 1;
				return attempts === 1
					? errorResponse("No pudimos cargar el historial de pagos.")
					: listResponse([DEBT_PAYMENT_FIXTURE]);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<DebtPaymentHistory debtId="debt_1" />);

		expect(
			await screen.findByText("No pudimos cargar el historial de pagos."),
		).toBeVisible();
		expect(screen.getByText("0 pagos")).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText("1 mar 2026")).toBeVisible();
		expect(screen.getByText("1 pago")).toBeVisible();
		expect(attempts).toBe(2);
	});
});
