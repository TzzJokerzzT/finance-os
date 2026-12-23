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

import { formatCop } from "@/src/components/ui";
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
import type { AmortizationScheduleView, DebtView } from "../utils/types";
import { DebtAmortizationTable } from "./debt-amortization-table";

const PLANNED_DEBT: DebtView = {
	...DEBT_FIXTURE,
	id: "debt_1",
	name: "Crédito libre inversión",
	frequency: "MONTHLY",
	annualRatePercent: 19.4,
	annualRateBps: 1940,
	paidInstallments: 2,
	totalInstallments: 14,
};

function isoDueDate(monthOffset: number): string {
	return new Date(Date.UTC(2026, 2 + monthOffset, 1)).toISOString();
}

function makeSchedule(
	installmentCount: number,
	startNumber = 3,
	overrides: Partial<AmortizationScheduleView> = {},
): AmortizationScheduleView {
	const installments = Array.from({ length: installmentCount }, (_, index) => {
		const openingBalance = 4_500_000 - index * 250_000;
		const principalAmount = 150_000 + index * 1_000;
		const interestAmount = 50_000 + index * 500;
		const extraPrincipalAmount = index === 1 ? 25_000 : 0;

		return {
			installmentNumber: startNumber + index,
			dueDate: isoDueDate(index),
			openingBalance,
			principalAmount,
			interestAmount,
			extraPrincipalAmount,
			totalPayment: principalAmount + interestAmount + extraPrincipalAmount,
			closingBalance: openingBalance - principalAmount - extraPrincipalAmount,
		};
	});
	const totalInterest = installments.reduce(
		(sum, installment) => sum + installment.interestAmount,
		0,
	);

	return {
		roundingPolicy: "HALF_UP_MINOR_UNITS",
		interestMethod: "FRENCH",
		frequency: "MONTHLY",
		annualRateBps: 1940,
		startingPrincipal: 4_500_000,
		installments,
		totalPrincipal: 4_500_000,
		totalInterest,
		totalPayment: 4_500_000 + totalInterest,
		estimatedPayoffDate: "2028-12-01T00:00:00.000Z",
		...overrides,
	};
}

function amortizationResponse(schedule: AmortizationScheduleView) {
	return HttpResponse.json({
		status: "success",
		data: schedule,
		message: "Amortización obtenida correctamente",
	});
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

describe("DebtAmortizationTable", () => {
	test("muestra cuotas con sus importes, destaca la cuota actual y muestra el abono extra", async () => {
		const schedule = makeSchedule(12);
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/amortization`), () =>
				amortizationResponse(schedule),
			),
		);

		renderWithProviders(<DebtAmortizationTable debt={PLANNED_DEBT} />);

		expect(
			await screen.findByText(
				"Crédito libre inversión · cuotas 3 a 14 de 14 · interés 1,62 % mensual",
			),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Tabla de amortización" }),
		).toBeVisible();
		expect(screen.getByText("Fecha estimada de pago")).toBeVisible();
		expect(screen.getByText("diciembre 2028")).toBeVisible();
		expect(screen.getByText("Interés total")).toBeVisible();
		expect(screen.getByText(formatCop(schedule.totalInterest))).toBeVisible();

		for (const column of [
			"Cuota",
			"Fecha",
			"Capital",
			"Interés",
			"Pago total",
			"Saldo",
		]) {
			expect(screen.getByRole("columnheader", { name: column })).toBeVisible();
		}

		const currentMarker = screen.getByText("cuota actual");
		const currentRow = currentMarker.closest("tr");

		if (!currentRow) {
			throw new Error("La fila de la cuota actual debe existir");
		}

		expect(currentRow).toHaveAttribute("aria-current", "true");
		expect(within(currentRow).getByText("3")).toBeVisible();
		expect(within(currentRow).getByText("1 mar 2026")).toBeVisible();
		expect(within(currentRow).getByText(formatCop(150_000))).toBeVisible();
		expect(within(currentRow).getByText(formatCop(50_000))).toBeVisible();
		expect(within(currentRow).getByText(formatCop(200_000))).toBeVisible();
		expect(within(currentRow).getByText(formatCop(4_350_000))).toBeVisible();

		const ordinaryRow = screen.getByText("1 abr 2026").closest("tr");

		if (!ordinaryRow) {
			throw new Error("La fila de la cuota siguiente debe existir");
		}

		expect(ordinaryRow).not.toHaveAttribute("aria-current");
		expect(within(ordinaryRow).getByText("abono extra")).toBeVisible();
		expect(within(ordinaryRow).getByText(formatCop(25_000))).toBeVisible();
		expect(
			within(currentRow).queryByText("abono extra"),
		).not.toBeInTheDocument();
	});

	test("muestra el estado de carga mientras llega la tabla", async () => {
		let releaseHandler: (() => void) | undefined;
		const gate = new Promise<void>((resolve) => {
			releaseHandler = resolve;
		});
		const schedule = makeSchedule(12);

		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/amortization`), async () => {
				await gate;
				return amortizationResponse(schedule);
			}),
		);

		renderWithProviders(<DebtAmortizationTable debt={PLANNED_DEBT} />);

		expect(
			screen.getByText("Cargando la tabla de amortización…"),
		).toBeVisible();

		releaseHandler?.();

		expect(await screen.findByText("cuota actual")).toBeVisible();
		expect(
			screen.queryByText("Cargando la tabla de amortización…"),
		).not.toBeInTheDocument();
	});

	test("pagina de 10 en 10, vuelve atrás y reinicia al cambiar de deuda", async () => {
		const firstSchedule = makeSchedule(12);
		const secondSchedule = makeSchedule(3, 1);
		const secondDebt: DebtView = {
			...PLANNED_DEBT,
			id: "debt_2",
			name: "Tarjeta de crédito",
			paidInstallments: 0,
			totalInstallments: 3,
		};

		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/:id/amortization`), ({ params }) =>
				String(params.id) === "debt_2"
					? amortizationResponse(secondSchedule)
					: amortizationResponse(firstSchedule),
			),
		);

		const user = userEvent.setup();
		const { rerender } = renderWithProviders(
			<DebtAmortizationTable debt={PLANNED_DEBT} />,
		);

		expect(await screen.findByText("cuotas 3 – 12 de 14")).toBeVisible();
		expect(screen.getByText("1 mar 2026")).toBeVisible();
		expect(screen.queryByText("1 ene 2027")).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Siguiente" }));

		expect(screen.getByText("cuotas 13 – 14 de 14")).toBeVisible();
		expect(screen.getByText("1 ene 2027")).toBeVisible();
		expect(screen.queryByText("1 mar 2026")).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();

		await user.click(screen.getByRole("button", { name: "Anterior" }));

		expect(screen.getByText("cuotas 3 – 12 de 14")).toBeVisible();
		expect(screen.getByText("1 mar 2026")).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Siguiente" }));
		expect(screen.getByText("cuotas 13 – 14 de 14")).toBeVisible();

		rerender(<DebtAmortizationTable debt={secondDebt} />);

		expect(await screen.findByText("cuotas 1 – 3 de 3")).toBeVisible();
		expect(screen.getByText("1 mar 2026")).toBeVisible();
	});

	test("muestra el error mapeado y Reintentar recarga la tabla", async () => {
		let requestCount = 0;
		const schedule = makeSchedule(12);

		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/amortization`), () => {
				requestCount += 1;

				if (requestCount === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "",
							errors: { code: "DEBT_NOT_FOUND", fields: null },
						},
						{ status: 404 },
					);
				}

				return amortizationResponse(schedule);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<DebtAmortizationTable debt={PLANNED_DEBT} />);

		expect(
			await screen.findByText("No encontramos la deuda solicitada."),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText("cuota actual")).toBeVisible();
		expect(requestCount).toBe(2);
	});

	test("muestra el estado vacío cuando el plan no tiene cuotas", async () => {
		const emptySchedule = makeSchedule(0, 3, {
			totalInterest: 0,
			totalPayment: 0,
		});
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_1/amortization`), () =>
				amortizationResponse(emptySchedule),
			),
		);

		renderWithProviders(<DebtAmortizationTable debt={PLANNED_DEBT} />);

		expect(await screen.findByText("Sin cuotas en el plan.")).toBeVisible();
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
	});

	test("muestra la tasa anual cuando la frecuencia no es mensual", async () => {
		const quarterlyDebt: DebtView = {
			...PLANNED_DEBT,
			id: "debt_q",
			frequency: "QUARTERLY",
			annualRatePercent: 12,
			annualRateBps: 1200,
			paidInstallments: 0,
			totalInstallments: 1,
		};
		const schedule = makeSchedule(1, 1, {
			frequency: "QUARTERLY",
			annualRateBps: 1200,
		});
		server.use(
			http.get(apiUrl(`${DEBTS_ENDPOINT}/debt_q/amortization`), () =>
				amortizationResponse(schedule),
			),
		);

		renderWithProviders(<DebtAmortizationTable debt={quarterlyDebt} />);

		expect(
			await screen.findByText(
				"Crédito libre inversión · cuotas 1 a 1 de 1 · interés 12 % anual",
			),
		).toBeVisible();
	});
});
