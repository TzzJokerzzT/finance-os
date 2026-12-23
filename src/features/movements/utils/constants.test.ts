import { describe, expect, test } from "vitest";

import {
	CATEGORY_TYPE_OPTIONS,
	DEFAULT_ADJUSTMENT_FORM_VALUES,
	DEFAULT_CATEGORY_FORM_VALUES,
	DEFAULT_REVERSE_TRANSACTION_FORM_VALUES,
	DEFAULT_TRANSACTION_FORM_VALUES,
	FIELD_ALIASES,
	TRANSACTION_STATUS_LABELS,
	TRANSACTION_STATUS_OPTIONS,
	TRANSACTION_TYPE_LABELS,
	TRANSACTION_TYPE_OPTIONS,
} from "./constants";

describe("constants de movimientos", () => {
	test("etiqueta los nueve tipos de transacción en español", () => {
		expect(TRANSACTION_TYPE_LABELS).toEqual({
			INCOME: "Ingreso",
			EXPENSE: "Gasto",
			TRANSFER: "Transferencia",
			ADJUSTMENT: "Ajuste",
			CREDIT_CARD_PURCHASE: "Compra con tarjeta",
			CREDIT_CARD_PAYMENT: "Pago de tarjeta",
			DEBT_PAYMENT: "Pago de deuda",
			GOAL_ALLOCATION: "Aporte a meta",
			REVERSAL: "Reversión",
		});
	});

	test("etiqueta los estados del backend", () => {
		expect(TRANSACTION_STATUS_LABELS).toEqual({
			DRAFT: "Borrador",
			POSTED: "Registrado",
		});
	});

	test("expone opciones {id, label} compatibles con Select y ComboBox", () => {
		expect(TRANSACTION_TYPE_OPTIONS).toContainEqual({
			id: "TRANSFER",
			label: "Transferencia",
		});
		expect(TRANSACTION_STATUS_OPTIONS).toEqual([
			{ id: "DRAFT", label: "Borrador" },
			{ id: "POSTED", label: "Registrado" },
		]);
		expect(CATEGORY_TYPE_OPTIONS).toEqual([
			{ id: "INCOME", label: "Ingreso" },
			{ id: "EXPENSE", label: "Gasto" },
		]);
	});

	test("normaliza los alias de campos del backend", () => {
		expect(FIELD_ALIASES.destinationaccountid).toBe("destinationAccountId");
		expect(FIELD_ALIASES.targetbalance).toBe("targetBalance");
		expect(FIELD_ALIASES.parentid).toBe("parentId");
	});

	test("ofrece valores por defecto de formulario sin mutar entre casos", () => {
		expect(DEFAULT_TRANSACTION_FORM_VALUES).toMatchObject({
			type: "INCOME",
			accountId: "",
			destinationAccountId: "",
			categoryId: "",
			amount: "",
			occurredAt: "",
			description: "",
			notes: "",
		});
		expect(DEFAULT_ADJUSTMENT_FORM_VALUES).toMatchObject({
			accountId: "",
			targetBalance: "",
			reason: "",
			occurredAt: "",
		});
		expect(DEFAULT_REVERSE_TRANSACTION_FORM_VALUES).toEqual({ reason: "" });
		expect(DEFAULT_CATEGORY_FORM_VALUES).toMatchObject({
			name: "",
			type: "EXPENSE",
			parentId: "",
			isActive: true,
		});
	});
});
