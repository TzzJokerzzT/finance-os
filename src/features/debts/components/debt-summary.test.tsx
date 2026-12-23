import { screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { DEBT_FIXTURE } from "../utils/test-fixtures";
import type { DebtView } from "../utils/types";
import { DebtSummary } from "./debt-summary";

function debt(overrides: Partial<DebtView>): DebtView {
	return { ...DEBT_FIXTURE, ...overrides };
}

describe("DebtSummary (S1, S9)", () => {
	test("muestra deuda total, cuota comprometida, obligaciones activas y próximo vencimiento", () => {
		const debts: DebtView[] = [
			debt({
				id: "debt_a",
				name: "Crédito A",
				remainingPrincipal: 4500000,
				installmentAmount: 250000,
				nextDueDate: "2026-05-01T00:00:00.000Z",
				status: "ACTIVE",
			}),
			debt({
				id: "debt_b",
				name: "Tarjeta B",
				remainingPrincipal: 1000000,
				installmentAmount: 150000,
				nextDueDate: "2026-04-01T00:00:00.000Z",
				status: "ACTIVE",
			}),
			debt({
				id: "debt_c",
				name: "Crédito cancelado",
				remainingPrincipal: 500000,
				installmentAmount: 50000,
				nextDueDate: "2026-03-01T00:00:00.000Z",
				status: "CANCELLED",
			}),
		];

		renderWithProviders(<DebtSummary debts={debts} />);

		const section = screen.getByRole("region", {
			name: "Resumen de deudas",
		});
		const totalCard = within(section).getByText("Deuda total").parentElement;
		expect(totalCard).not.toBeNull();
		expect(
			within(totalCard as HTMLElement).getByText("$6.000.000"),
		).toBeVisible();

		const commitmentCard = within(section).getByText(
			"Cuota mensual comprometida",
		).parentElement;
		expect(commitmentCard).not.toBeNull();
		expect(
			within(commitmentCard as HTMLElement).getByText("$400.000"),
		).toBeVisible();

		const activeCard = within(section).getByText(
			"Obligaciones activas",
		).parentElement;
		expect(activeCard).not.toBeNull();
		expect(within(activeCard as HTMLElement).getByText("2")).toBeVisible();

		const nextCard = within(section).getByText(
			"Próximo vencimiento",
		).parentElement;
		expect(nextCard).not.toBeNull();
		expect(
			within(nextCard as HTMLElement).getByText("1 abr 2026"),
		).toBeVisible();
	});

	test("normaliza las cuotas semanales, quincenales y trimestrales a equivalente mensual", () => {
		const debts: DebtView[] = [
			debt({
				id: "debt_w",
				frequency: "WEEKLY",
				installmentAmount: 120000,
				nextDueDate: "2026-05-01T00:00:00.000Z",
				status: "ACTIVE",
			}),
			debt({
				id: "debt_bw",
				frequency: "BIWEEKLY",
				installmentAmount: 180000,
				nextDueDate: "2026-05-08T00:00:00.000Z",
				status: "ACTIVE",
			}),
			debt({
				id: "debt_q",
				frequency: "QUARTERLY",
				installmentAmount: 300000,
				nextDueDate: "2026-06-01T00:00:00.000Z",
				status: "ACTIVE",
			}),
		];

		renderWithProviders(<DebtSummary debts={debts} />);

		const commitmentCard = screen.getByText(
			"Cuota mensual comprometida",
		).parentElement;
		expect(commitmentCard).not.toBeNull();
		expect(
			within(commitmentCard as HTMLElement).getByText("$1.010.000"),
		).toBeVisible();
	});
});
