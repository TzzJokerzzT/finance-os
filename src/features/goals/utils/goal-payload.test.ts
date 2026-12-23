import { describe, expect, test } from "vitest";

import {
	daysRemaining,
	monthsRemaining,
	suggestedMonthlyContribution,
	toCreateGoalContributionPayload,
	toCreateGoalWithdrawalPayload,
	toCreateSavingsGoalPayload,
	toUpdateSavingsGoalPayload,
} from "./goal-payload";
import type {
	GoalContributionFormValues,
	GoalWithdrawalFormValues,
	SavingsGoalFormValues,
} from "./types";

const GOAL_VALUES: SavingsGoalFormValues = {
	name: "  Viaje a Japón  ",
	description: "  Ahorro para el viaje  ",
	targetAmount: "5.000.000",
	targetDate: "2027-07-01",
	priority: "HIGH",
	accountId: "  acc_1  ",
};

const CONTRIBUTION_VALUES: GoalContributionFormValues = {
	accountId: "  acc_1  ",
	amount: "200.000",
	occurredAt: "2026-03-01",
	notes: "  Aporte marzo  ",
	idempotencyKey: "  idem_1  ",
};

const WITHDRAWAL_VALUES: GoalWithdrawalFormValues = {
	amount: "150.000",
	destinationAccountId: "  acc_2  ",
	occurredAt: "2026-04-01",
	notes: "  Retiro parcial  ",
	idempotencyKey: "  idem_2  ",
};

describe("toCreateSavingsGoalPayload", () => {
	test("traduce al contrato exacto de POST con fecha ISO y monto entero", () => {
		expect(toCreateSavingsGoalPayload(GOAL_VALUES)).toEqual({
			accountId: "acc_1",
			name: "Viaje a Japón",
			description: "Ahorro para el viaje",
			targetAmount: 5000000,
			targetDate: "2027-07-01T00:00:00.000Z",
			priority: "HIGH",
		});
	});

	test("omite descripción y fecha objetivo vacías", () => {
		const payload = toCreateSavingsGoalPayload({
			...GOAL_VALUES,
			description: "   ",
			targetDate: "   ",
		});

		expect(payload).not.toHaveProperty("description");
		expect(payload).not.toHaveProperty("targetDate");
	});

	test("no muta los valores del formulario", () => {
		const values = { ...GOAL_VALUES };

		toCreateSavingsGoalPayload(values);

		expect(values).toEqual(GOAL_VALUES);
	});
});

describe("toUpdateSavingsGoalPayload", () => {
	test("sin original envía los campos editables y nunca acumulado", () => {
		const payload = toUpdateSavingsGoalPayload(GOAL_VALUES);

		expect(payload).toEqual({
			name: "Viaje a Japón",
			description: "Ahorro para el viaje",
			targetAmount: 5000000,
			targetDate: "2027-07-01T00:00:00.000Z",
			priority: "HIGH",
		});
		expect(payload).not.toHaveProperty("accountId");
		expect(payload).not.toHaveProperty("accumulatedAmount");
	});

	test("con original omite los campos que no cambiaron", () => {
		const original: SavingsGoalFormValues = {
			...GOAL_VALUES,
			name: "Viaje a Japón",
			description: "Ahorro para el viaje",
		};

		expect(
			toUpdateSavingsGoalPayload(
				{ ...original, name: "  Viaje a Europa  " },
				original,
			),
		).toEqual({ name: "Viaje a Europa" });
	});

	test("detecta cambios y limpia descripción y fecha con null", () => {
		const original: SavingsGoalFormValues = {
			...GOAL_VALUES,
			name: "Viaje a Japón",
			description: "Ahorro para el viaje",
		};

		expect(
			toUpdateSavingsGoalPayload(
				{
					...original,
					description: "   ",
					targetDate: "",
					priority: "LOW",
					targetAmount: "6.000.000",
				},
				original,
			),
		).toEqual({
			description: null,
			targetDate: null,
			priority: "LOW",
			targetAmount: 6000000,
		});
	});

	test("incluye status solo cuando cambia", () => {
		const original: SavingsGoalFormValues = {
			...GOAL_VALUES,
			name: "Viaje a Japón",
			description: "Ahorro para el viaje",
			status: "ACTIVE",
		};

		expect(
			toUpdateSavingsGoalPayload({ ...original, status: "PAUSED" }, original),
		).toEqual({ status: "PAUSED" });
		expect(toUpdateSavingsGoalPayload(original, original)).toEqual({});
	});
});

describe("toCreateGoalContributionPayload", () => {
	test("traduce el aporte con cuenta origen, monto y fecha ISO", () => {
		expect(toCreateGoalContributionPayload(CONTRIBUTION_VALUES)).toEqual({
			amount: 200000,
			occurredAt: "2026-03-01T00:00:00.000Z",
			sourceAccountId: "acc_1",
			notes: "Aporte marzo",
			idempotencyKey: "idem_1",
		});
	});

	test("incluye transactionId opcional y omite notas vacías", () => {
		const payload = toCreateGoalContributionPayload({
			...CONTRIBUTION_VALUES,
			transactionId: "  tx_1  ",
			notes: "   ",
			idempotencyKey: undefined,
		});

		expect(payload).toEqual({
			amount: 200000,
			occurredAt: "2026-03-01T00:00:00.000Z",
			sourceAccountId: "acc_1",
			transactionId: "tx_1",
		});
	});
});

describe("toCreateGoalWithdrawalPayload", () => {
	test("traduce el retiro con cuenta destino opcional y fecha ISO", () => {
		expect(toCreateGoalWithdrawalPayload(WITHDRAWAL_VALUES)).toEqual({
			amount: 150000,
			occurredAt: "2026-04-01T00:00:00.000Z",
			destinationAccountId: "acc_2",
			notes: "Retiro parcial",
			idempotencyKey: "idem_2",
		});
	});

	test("omite destino, notas e idempotencia vacíos", () => {
		const payload = toCreateGoalWithdrawalPayload({
			...WITHDRAWAL_VALUES,
			destinationAccountId: "   ",
			notes: "   ",
			idempotencyKey: "",
		});

		expect(payload).toEqual({
			amount: 150000,
			occurredAt: "2026-04-01T00:00:00.000Z",
		});
	});
});

describe("helpers de plazo y aporte sugerido", () => {
	const now = new Date(2026, 10, 15);

	test("calcula días y meses restantes desde fechas date-only o ISO", () => {
		expect(daysRemaining("2026-11-20", now)).toBe(5);
		expect(daysRemaining("2027-07-01T00:00:00.000Z", now)).toBe(228);
		expect(monthsRemaining("2027-07-01", now)).toBe(8);
		expect(monthsRemaining("2026-11-15", now)).toBe(0);
		expect(daysRemaining("no-es-fecha", now)).toBeNull();
		expect(monthsRemaining("no-es-fecha", now)).toBeNull();
	});

	test("sugiere el aporte mensual redondeando hacia arriba", () => {
		expect(suggestedMonthlyContribution(4000000, "2027-07-01", now)).toBe(
			500000,
		);
		expect(suggestedMonthlyContribution(4100000, "2027-07-01", now)).toBe(
			512500,
		);
		expect(suggestedMonthlyContribution(0, "2027-07-01", now)).toBe(0);
		expect(
			suggestedMonthlyContribution(1000000, "no-es-fecha", now),
		).toBeNull();
	});
});
