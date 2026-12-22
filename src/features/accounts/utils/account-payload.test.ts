import { describe, expect, test } from "vitest";

import {
	toCreateAccountPayload,
	toUpdateAccountPayload,
} from "./account-payload";
import type { AccountFormValues } from "./types";

const VALUES: AccountFormValues = {
	name: "  Ahorro principal  ",
	institution: "  Bancolombia  ",
	type: "SAVINGS",
	currency: "COP",
	initialBalance: "1.500.000",
	openedAt: "2024-12-31",
	creditLimit: "",
	billingDay: "",
	paymentDueDay: "",
};

describe("toCreateAccountPayload", () => {
	test("traduce los valores al contrato exacto de POST", () => {
		const payload = toCreateAccountPayload(VALUES);

		expect(payload).toEqual({
			name: "Ahorro principal",
			type: "SAVINGS",
			institution: "Bancolombia",
			currency: "COP",
			initialBalance: 1500000,
			openedAt: "2024-12-31T00:00:00.000Z",
		});
		expect(Object.keys(payload).sort()).toEqual([
			"currency",
			"initialBalance",
			"institution",
			"name",
			"openedAt",
			"type",
		]);
	});

	test("omite los campos opcionales vacíos", () => {
		const payload = toCreateAccountPayload({
			...VALUES,
			institution: "   ",
			initialBalance: "",
			openedAt: "",
		});

		expect(payload).toEqual({
			name: "Ahorro principal",
			type: "SAVINGS",
			currency: "COP",
		});
	});

	test("conserva el saldo negativo y el cero explícito", () => {
		expect(
			toCreateAccountPayload({
				...VALUES,
				initialBalance: "-2.500",
			}).initialBalance,
		).toBe(-2500);
		expect(
			toCreateAccountPayload({
				...VALUES,
				initialBalance: "0",
			}).initialBalance,
		).toBe(0);
	});

	test("incluye los campos de tarjeta solo cuando el tipo es tarjeta", () => {
		const card = toCreateAccountPayload({
			...VALUES,
			type: "CREDIT_CARD",
			creditLimit: "5.000.000",
			billingDay: "15",
			paymentDueDay: "10",
		});

		expect(card).toMatchObject({
			creditLimit: 5000000,
			billingDay: 15,
			paymentDueDay: 10,
		});

		const savings = toCreateAccountPayload({
			...VALUES,
			type: "SAVINGS",
			creditLimit: "5.000.000",
			billingDay: "15",
			paymentDueDay: "10",
		});

		expect(savings).not.toHaveProperty("creditLimit");
		expect(savings).not.toHaveProperty("billingDay");
		expect(savings).not.toHaveProperty("paymentDueDay");
	});

	test("omite los campos de tarjeta vacíos aunque el tipo sea tarjeta", () => {
		const payload = toCreateAccountPayload({
			...VALUES,
			type: "CREDIT_CARD",
			creditLimit: "",
			billingDay: "",
			paymentDueDay: "",
		});

		expect(payload).not.toHaveProperty("creditLimit");
		expect(payload).not.toHaveProperty("billingDay");
		expect(payload).not.toHaveProperty("paymentDueDay");
	});

	test("no muta los valores del formulario", () => {
		const values = { ...VALUES };

		toCreateAccountPayload(values);

		expect(values).toEqual(VALUES);
	});
});

describe("toUpdateAccountPayload", () => {
	test("solo incluye los campos que acepta el PATCH parcial", () => {
		const payload = toUpdateAccountPayload({
			...VALUES,
			type: "CREDIT_CARD",
			creditLimit: "5.000.000",
			billingDay: "15",
			paymentDueDay: "10",
			isActive: false,
		});

		expect(payload).toEqual({
			name: "Ahorro principal",
			institution: "Bancolombia",
			isActive: false,
			creditLimit: 5000000,
			billingDay: 15,
			paymentDueDay: 10,
		});
		expect(payload).not.toHaveProperty("type");
		expect(payload).not.toHaveProperty("currency");
		expect(payload).not.toHaveProperty("initialBalance");
		expect(payload).not.toHaveProperty("openedAt");
	});

	test("envía institution null al limpiarla y omite campos de tarjeta si no aplican", () => {
		const payload = toUpdateAccountPayload({
			...VALUES,
			institution: "   ",
			type: "SAVINGS",
			creditLimit: "5.000.000",
			billingDay: "15",
			paymentDueDay: "10",
		});

		expect(payload).toEqual({
			name: "Ahorro principal",
			institution: null,
		});
	});

	test("envía null al limpiar días de tarjeta y omite cupo vacío", () => {
		const payload = toUpdateAccountPayload({
			...VALUES,
			type: "CREDIT_CARD",
			institution: "",
			creditLimit: "",
			billingDay: "",
			paymentDueDay: "",
		});

		expect(payload).toEqual({
			name: "Ahorro principal",
			institution: null,
			billingDay: null,
			paymentDueDay: null,
		});
		expect(payload).not.toHaveProperty("creditLimit");
	});

	test("solo envía isActive cuando viene definido", () => {
		expect(toUpdateAccountPayload({ ...VALUES, isActive: true })).toMatchObject(
			{ isActive: true },
		);
		expect(toUpdateAccountPayload({ ...VALUES })).not.toHaveProperty(
			"isActive",
		);
	});

	test("no muta los valores del formulario", () => {
		const values = { ...VALUES };

		toUpdateAccountPayload(values);

		expect(values).toEqual(VALUES);
	});
});
