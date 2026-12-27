// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { monthsRemaining } from "../utils/goal-payload";
import { GOAL_FIXTURE } from "../utils/test-fixtures";
import type { SavingsGoalView } from "../utils/types";
import { GoalCard } from "./goal-card";

function expectedTargetDateLabel(targetDate: string): string {
	const months = monthsRemaining(targetDate);
	const monthYear = "julio de 2027";

	if (months === null) {
		return monthYear;
	}

	return `${monthYear} · faltan ${months} mes${months === 1 ? "" : "es"}`;
}

const COMPLETED_GOAL: SavingsGoalView = {
	...GOAL_FIXTURE,
	id: "goal_done",
	name: "Curso de inglés",
	status: "COMPLETED",
	accumulatedAmount: 5000000,
	remainingAmount: 0,
	progressPercent: 100,
	suggestedMonthlyContribution: null,
	updatedAt: "2026-09-12T15:00:00.000Z",
};

describe("GoalCard (S1, S3, S5)", () => {
	test("muestra anillo de progreso accesible, restante, fecha objetivo y aporte sugerido", async () => {
		const onContribute = vi.fn();
		const onShowContributions = vi.fn();
		const onEdit = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<GoalCard
				goal={GOAL_FIXTURE}
				accountName="Ahorros"
				onContribute={onContribute}
				onShowContributions={onShowContributions}
				onEdit={onEdit}
			/>,
		);

		expect(
			screen.getByRole("heading", { level: 3, name: "Viaje a Japón" }),
		).toBeVisible();
		expect(screen.getByText("Creada el 1 de enero de 2026")).toBeVisible();
		expect(screen.getByText("En curso")).toBeVisible();

		const progress = screen.getByRole("progressbar", {
			name: "Progreso de Viaje a Japón",
		});
		expect(progress).toHaveAttribute("aria-valuenow", "60");
		expect(progress).toHaveAttribute("aria-valuemin", "0");
		expect(progress).toHaveAttribute("aria-valuemax", "100");
		expect(progress).toHaveTextContent("60 %");

		expect(screen.getByText("$3.000.000 de $5.000.000 · 60 %")).toBeVisible();
		expect(screen.getByText("Restante")).toBeVisible();
		expect(screen.getByText("$2.000.000")).toBeVisible();
		expect(screen.getByText("Fecha objetivo")).toBeVisible();
		expect(
			screen.getByText(
				expectedTargetDateLabel(GOAL_FIXTURE.targetDate as string),
			),
		).toBeVisible();
		expect(screen.getByText("Aporte mensual sugerido")).toBeVisible();
		expect(screen.getByText("$500.000")).toBeVisible();
		expect(screen.getByText("Cuenta asociada")).toBeVisible();
		expect(screen.getByText("Ahorros")).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Aportar" }));
		await user.click(screen.getByRole("button", { name: "Ver aportes" }));
		await user.click(screen.getByRole("button", { name: "Editar" }));

		expect(onContribute).toHaveBeenCalledTimes(1);
		expect(onShowContributions).toHaveBeenCalledTimes(1);
		expect(onEdit).toHaveBeenCalledTimes(1);
	});

	test("distingue los estados En curso y Cumplida con texto visible y marca la tarjeta seleccionada", () => {
		renderWithProviders(
			<>
				<GoalCard goal={GOAL_FIXTURE} accountName="Ahorros" />
				<GoalCard goal={COMPLETED_GOAL} accountName="Ahorros" selected />
			</>,
		);

		expect(screen.getByText("En curso")).toBeVisible();
		expect(screen.getByText("Cumplida")).toBeVisible();

		const activeProgress = screen.getByRole("progressbar", {
			name: "Progreso de Viaje a Japón",
		});
		expect(activeProgress).toHaveAttribute("aria-valuenow", "60");

		const doneProgress = screen.getByRole("progressbar", {
			name: "Progreso de Curso de inglés",
		});
		expect(doneProgress).toHaveAttribute("aria-valuenow", "100");
		expect(doneProgress).toHaveTextContent("100 %");

		const doneArticle = doneProgress.closest("article");
		expect(doneArticle).not.toBeNull();
		expect(doneArticle).toHaveAttribute("aria-current", "true");

		const doneCard = within(doneArticle as HTMLElement);
		expect(
			doneCard.getByText("$5.000.000 de $5.000.000 · 100 %"),
		).toBeVisible();
		expect(
			doneCard.getByText("Cerrada el 12 de septiembre de 2026"),
		).toBeVisible();
		expect(doneCard.getByText("—")).toBeVisible();
	});

	test("KAN-328: «Creada el» usa el día local del espacio y no el día UTC", () => {
		renderWithProviders(
			<GoalCard
				goal={{
					...GOAL_FIXTURE,
					status: "ACTIVE",
					createdAt: "2026-12-27T00:55:00.000Z",
				}}
			/>,
		);

		expect(screen.getByText("Creada el 26 de diciembre de 2026")).toBeVisible();
	});
});
