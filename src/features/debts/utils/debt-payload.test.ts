import { describe, expect, test } from "vitest";

import {
	formatBpsToPercent,
	formatDebtTotal,
	toCreateDebtPayload,
	toRegisterDebtPaymentPayload,
	toSimulateExtraPaymentsPayload,
	toUpdateDebtPayload,
} from "./debt-payload";
import type {
	DebtFormValues,
	DebtPaymentFormValues,
	SimulationFormValues,
} from "./types";

const DEBT_VALUES: DebtFormValues = {
	name: "  Crédito libre inversión  ",
	creditor: "  Bancolombia  ",
	type: "PERSONAL_LOAN",
	currency: "COP",
	initialPrincipal: "5.000.000",
	annualRatePercent: "19,4",
	interestMethod: "FRENCH",
	installmentAmount: "250.000",
	frequency: "MONTHLY",
	totalInstallments: "36",
	startDate: "2026-01-01",
	nextDueDate: "2026-02-01",
	notes: "  Consumo  ",
};

const PAYMENT_VALUES: DebtPaymentFormValues = {
	sourceAccountId: "  acc_1  ",
	principalAmount: "200.000",
	interestAmount: "40.000",
	insuranceAmount: "10.000",
	feesAmount: "0",
	occurredAt: "2026-03-01",
	notes: "  Pago cuota 3  ",
	idempotencyKey: "  idem_1  ",
};

const SIMULATION_VALUES: SimulationFormValues = {
	strategy: "REDUCE_TERM",
	oneTimeExtraAmount: "0",
	recurringExtraAmount: "150.000",
	applyAtInstallment: "3",
};

describe("formatBpsToPercent", () => {
	test("formatea puntos básicos con coma decimal y sin ceros sobrantes", () => {
		expect(formatBpsToPercent(1940)).toBe("19,4");
		expect(formatBpsToPercent(1900)).toBe("19");
		expect(formatBpsToPercent(1905)).toBe("19,05");
		expect(formatBpsToPercent(50000)).toBe("500");
		expect(formatBpsToPercent(0)).toBe("0");
	});
});

describe("formatDebtTotal", () => {
	test("formatea el importe en pesos colombianos", () => {
		expect(formatDebtTotal(4250000)).toBe("$4.250.000");
		expect(formatDebtTotal(0)).toBe("$0");
	});
});

describe("toCreateDebtPayload", () => {
	test("traduce al contrato exacto de POST con bps y fechas ISO", () => {
		expect(toCreateDebtPayload(DEBT_VALUES)).toEqual({
			name: "Crédito libre inversión",
			creditor: "Bancolombia",
			type: "PERSONAL_LOAN",
			currency: "COP",
			initialPrincipal: 5000000,
			annualRateBps: 1940,
			interestMethod: "FRENCH",
			installmentAmount: 250000,
			frequency: "MONTHLY",
			totalInstallments: 36,
			startDate: "2026-01-01T00:00:00.000Z",
			nextDueDate: "2026-02-01T00:00:00.000Z",
			notes: "Consumo",
		});
	});

	test("acepta la tasa con punto decimal", () => {
		expect(
			toCreateDebtPayload({
				...DEBT_VALUES,
				annualRatePercent: "19.4",
			}).annualRateBps,
		).toBe(1940);
	});

	test("omite los campos opcionales vacíos", () => {
		const payload = toCreateDebtPayload({
			...DEBT_VALUES,
			currency: "   ",
			installmentAmount: "   ",
			nextDueDate: "   ",
			notes: "   ",
		});

		expect(payload).not.toHaveProperty("currency");
		expect(payload).not.toHaveProperty("installmentAmount");
		expect(payload).not.toHaveProperty("nextDueDate");
		expect(payload).not.toHaveProperty("notes");
	});

	test("no muta los valores del formulario", () => {
		const values = { ...DEBT_VALUES };

		toCreateDebtPayload(values);

		expect(values).toEqual(DEBT_VALUES);
	});
});

describe("toUpdateDebtPayload", () => {
	test("sin original envía solo los campos editables por el PATCH", () => {
		const payload = toUpdateDebtPayload(DEBT_VALUES);

		expect(payload).toEqual({
			name: "Crédito libre inversión",
			creditor: "Bancolombia",
			notes: "Consumo",
		});
		expect(payload).not.toHaveProperty("initialPrincipal");
		expect(payload).not.toHaveProperty("annualRateBps");
		expect(payload).not.toHaveProperty("interestMethod");
		expect(payload).not.toHaveProperty("installmentAmount");
		expect(payload).not.toHaveProperty("frequency");
		expect(payload).not.toHaveProperty("totalInstallments");
		expect(payload).not.toHaveProperty("startDate");
		expect(payload).not.toHaveProperty("nextDueDate");
	});

	test("con original omite los campos que no cambiaron", () => {
		const original: DebtFormValues = {
			...DEBT_VALUES,
			name: "Crédito libre inversión",
			creditor: "Bancolombia",
			notes: "Consumo",
		};

		expect(
			toUpdateDebtPayload(
				{
					...original,
					name: "  Crédito renovado  ",
				},
				original,
			),
		).toEqual({ name: "Crédito renovado" });
	});

	test("detecta cambios en acreedor y notas, y limpia notas con null", () => {
		const original: DebtFormValues = {
			...DEBT_VALUES,
			name: "Crédito libre inversión",
			creditor: "Bancolombia",
			notes: "Consumo",
		};

		expect(
			toUpdateDebtPayload(
				{
					...original,
					creditor: "Davivienda",
					notes: "   ",
				},
				original,
			),
		).toEqual({ creditor: "Davivienda", notes: null });
	});

	test("sin cambios devuelve un cuerpo vacío", () => {
		const normalized: DebtFormValues = {
			...DEBT_VALUES,
			name: "Crédito libre inversión",
			creditor: "Bancolombia",
			notes: "Consumo",
		};

		expect(toUpdateDebtPayload(normalized, normalized)).toEqual({});
	});
});

describe("toRegisterDebtPaymentPayload", () => {
	test("traduce el pago al contrato exacto con fecha ISO y montos enteros", () => {
		expect(toRegisterDebtPaymentPayload(PAYMENT_VALUES)).toEqual({
			sourceAccountId: "acc_1",
			principalAmount: 200000,
			interestAmount: 40000,
			insuranceAmount: 10000,
			feesAmount: 0,
			occurredAt: "2026-03-01T00:00:00.000Z",
			notes: "Pago cuota 3",
			idempotencyKey: "idem_1",
		});
	});

	test("omite notas e idempotencia vacías sin perder componentes en cero", () => {
		const payload = toRegisterDebtPaymentPayload({
			...PAYMENT_VALUES,
			interestAmount: "0",
			insuranceAmount: "0",
			notes: "  ",
			idempotencyKey: undefined,
		});

		expect(payload).toEqual({
			sourceAccountId: "acc_1",
			principalAmount: 200000,
			interestAmount: 0,
			insuranceAmount: 0,
			feesAmount: 0,
			occurredAt: "2026-03-01T00:00:00.000Z",
		});
	});
});

describe("toSimulateExtraPaymentsPayload", () => {
	test("traduce la simulación con montos enteros y estrategia", () => {
		expect(toSimulateExtraPaymentsPayload(SIMULATION_VALUES)).toEqual({
			strategy: "REDUCE_TERM",
			oneTimeExtraAmount: 0,
			recurringExtraAmount: 150000,
			applyAtInstallment: 3,
		});
	});

	test("admite abono único y estrategia de reducción de cuota", () => {
		expect(
			toSimulateExtraPaymentsPayload({
				strategy: "REDUCE_PAYMENT",
				oneTimeExtraAmount: "50.000",
				recurringExtraAmount: "0",
				applyAtInstallment: "1",
			}),
		).toEqual({
			strategy: "REDUCE_PAYMENT",
			oneTimeExtraAmount: 50000,
			recurringExtraAmount: 0,
			applyAtInstallment: 1,
		});
	});
});
