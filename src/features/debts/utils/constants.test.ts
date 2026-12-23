import { describe, expect, test } from "vitest";

import {
	DEBT_FREQUENCY_LABELS,
	DEBT_FREQUENCY_OPTIONS,
	DEBT_STATUS_LABELS,
	DEBT_STATUS_OPTIONS,
	DEBT_TYPE_LABELS,
	DEBT_TYPE_OPTIONS,
	DEFAULT_DEBT_FORM_VALUES,
	DEFAULT_DEBT_PAYMENT_FORM_VALUES,
	DEFAULT_SIMULATION_FORM_VALUES,
	FIELD_ALIASES,
	INTEREST_METHOD_LABELS,
	INTEREST_METHOD_OPTIONS,
	SIMULATION_STRATEGY_LABELS,
	SIMULATION_STRATEGY_OPTIONS,
} from "./constants";

describe("constants de deudas", () => {
	test("etiqueta tipos de deuda del backend en español", () => {
		expect(DEBT_TYPE_LABELS).toEqual({
			PERSONAL_LOAN: "Préstamo personal",
			BANK_LOAN: "Préstamo bancario",
			CREDIT_CARD: "Tarjeta de crédito",
			OTHER: "Otra obligación",
		});
		expect(DEBT_TYPE_OPTIONS).toEqual([
			{ id: "PERSONAL_LOAN", label: "Préstamo personal" },
			{ id: "BANK_LOAN", label: "Préstamo bancario" },
			{ id: "CREDIT_CARD", label: "Tarjeta de crédito" },
			{ id: "OTHER", label: "Otra obligación" },
		]);
	});

	test("etiqueta métodos de interés, frecuencias y estados", () => {
		expect(INTEREST_METHOD_LABELS).toEqual({
			FRENCH: "Francés (cuota fija)",
			GERMAN: "Alemán (capital fijo)",
			SIMPLE: "Interés simple",
			ZERO_INTEREST: "Sin interés",
		});
		expect(INTEREST_METHOD_OPTIONS).toHaveLength(4);
		expect(DEBT_FREQUENCY_LABELS).toEqual({
			WEEKLY: "Semanal",
			BIWEEKLY: "Quincenal",
			MONTHLY: "Mensual",
			QUARTERLY: "Trimestral",
		});
		expect(DEBT_FREQUENCY_OPTIONS).toContainEqual({
			id: "BIWEEKLY",
			label: "Quincenal",
		});
		expect(DEBT_STATUS_LABELS).toEqual({
			ACTIVE: "Activa",
			PAID_OFF: "Pagada",
			CANCELLED: "Cancelada",
		});
		expect(DEBT_STATUS_OPTIONS).toEqual([
			{ id: "ACTIVE", label: "Activa" },
			{ id: "PAID_OFF", label: "Pagada" },
			{ id: "CANCELLED", label: "Cancelada" },
		]);
	});

	test("expone las estrategias de simulación con etiquetas claras", () => {
		expect(SIMULATION_STRATEGY_LABELS).toEqual({
			REDUCE_TERM: "Reducir plazo",
			REDUCE_PAYMENT: "Reducir cuota",
		});
		expect(SIMULATION_STRATEGY_OPTIONS).toEqual([
			{ id: "REDUCE_TERM", label: "Reducir plazo" },
			{ id: "REDUCE_PAYMENT", label: "Reducir cuota" },
		]);
	});

	test("normaliza los alias de campos del backend", () => {
		expect(FIELD_ALIASES.creditor).toBe("creditor");
		expect(FIELD_ALIASES.initialprincipal).toBe("initialPrincipal");
		expect(FIELD_ALIASES.annualratebps).toBe("annualRateBps");
		expect(FIELD_ALIASES.annualratepercent).toBe("annualRatePercent");
		expect(FIELD_ALIASES.interestmethod).toBe("interestMethod");
		expect(FIELD_ALIASES.totalinstallments).toBe("totalInstallments");
		expect(FIELD_ALIASES.nextduedate).toBe("nextDueDate");
		expect(FIELD_ALIASES.sourceaccountid).toBe("sourceAccountId");
		expect(FIELD_ALIASES.principalamount).toBe("principalAmount");
		expect(FIELD_ALIASES.insuranceamount).toBe("insuranceAmount");
		expect(FIELD_ALIASES.recurringextraamount).toBe("recurringExtraAmount");
	});

	test("ofrece valores por defecto de los formularios", () => {
		expect(DEFAULT_DEBT_FORM_VALUES).toEqual({
			name: "",
			creditor: "",
			type: "PERSONAL_LOAN",
			currency: "COP",
			initialPrincipal: "",
			annualRatePercent: "",
			interestMethod: "FRENCH",
			installmentAmount: "",
			frequency: "MONTHLY",
			totalInstallments: "",
			startDate: "",
			nextDueDate: "",
			notes: "",
		});
		expect(DEFAULT_DEBT_PAYMENT_FORM_VALUES).toEqual({
			sourceAccountId: "",
			principalAmount: "",
			interestAmount: "0",
			insuranceAmount: "0",
			feesAmount: "0",
			occurredAt: "",
			notes: "",
		});
		expect(DEFAULT_SIMULATION_FORM_VALUES).toEqual({
			strategy: "REDUCE_TERM",
			oneTimeExtraAmount: "0",
			recurringExtraAmount: "0",
			applyAtInstallment: "1",
		});
	});
});
