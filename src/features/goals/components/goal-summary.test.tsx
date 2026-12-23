// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { GOAL_FIXTURE } from "../utils/test-fixtures";
import type { SavingsGoalView } from "../utils/types";
import { GoalSummary } from "./goal-summary";

const COMPLETED_GOAL: SavingsGoalView = {
	...GOAL_FIXTURE,
	id: "goal_done",
	name: "Curso de inglés",
	status: "COMPLETED",
	targetAmount: 5000000,
	accumulatedAmount: 5000000,
	remainingAmount: 0,
	progressPercent: 100,
};

const PAUSED_GOAL: SavingsGoalView = {
	...GOAL_FIXTURE,
	id: "goal_paused",
	name: "Fondo de emergencia",
	status: "PAUSED",
	targetAmount: 2000000,
	accumulatedAmount: 1000000,
	remainingAmount: 1000000,
	progressPercent: 50,
};

describe("GoalSummary (S1, S5)", () => {
	test("calcula el ahorro acumulado, el porcentaje del objetivo y los conteos por estado", () => {
		renderWithProviders(
			<GoalSummary goals={[GOAL_FIXTURE, COMPLETED_GOAL, PAUSED_GOAL]} />,
		);

		const summary = screen.getByRole("region", {
			name: "Resumen de metas de ahorro",
		});
		const view = within(summary);

		expect(view.getByText("Ahorro acumulado")).toBeVisible();
		expect(view.getByText("$9.000.000")).toBeVisible();
		expect(view.getByText("75 % del objetivo")).toBeVisible();
		expect(view.getByText("de $12.000.000 objetivo")).toBeVisible();

		const activeCard = view.getByText("Metas en curso").closest("div");
		expect(within(activeCard as HTMLElement).getByText("1")).toBeVisible();

		const completedCard = view.getByText("Metas cumplidas").closest("div");
		expect(within(completedCard as HTMLElement).getByText("1")).toBeVisible();

		const pausedCard = view.getByText("Metas pausadas").closest("div");
		expect(within(pausedCard as HTMLElement).getByText("1")).toBeVisible();
	});
});
