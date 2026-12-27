import { describe, expect, test } from "vitest";

import {
	toAdjustBalancePayload,
	toCreateCreditCardPaymentPayload,
	toCreateCreditCardPurchasePayload,
	toCreateTransactionPayload,
	toReverseTransactionPayload,
	toUpdateDraftPayload,
} from "./transaction-payload";
import type {
	AdjustmentFormValues,
	CardPaymentFormValues,
	ReverseTransactionFormValues,
	TransactionFormValues,
} from "./types";

const VALUES: TransactionFormValues = {
	type: "EXPENSE",
	accountId: "  acc_1  ",
	destinationAccountId: "",
	categoryId: "  cat_1  ",
	amount: "1.500.000",
	occurredAt: "2024-12-31",
	description: "  Compra de mercado  ",
	notes: "  sin factura  ",
};

describe("toCreateTransactionPayload", () => {
	test("traduce gasto al contrato exacto de POST", () => {
		const payload = toCreateTransactionPayload(VALUES);

		expect(payload).toEqual({
			type: "EXPENSE",
			accountId: "acc_1",
			categoryId: "cat_1",
			amount: 1500000,
			occurredAt: "2024-12-31T05:00:00.000Z",
			description: "Compra de mercado",
			notes: "sin factura",
		});
		expect(payload).not.toHaveProperty("destinationAccountId");
		expect(payload).not.toHaveProperty("idempotencyKey");
		expect(payload).not.toHaveProperty("status");
	});

	test("KAN-294: el primer día del mes se ancla a la zona del espacio", () => {
		const values = { ...VALUES, occurredAt: "2026-12-01" };
		const bogota = toCreateTransactionPayload(values, "America/Bogota");
		expect(bogota.occurredAt).toBe("2026-12-01T05:00:00.000Z");
		const madrid = toCreateTransactionPayload(values, "Europe/Madrid");
		expect(madrid.occurredAt).toBe("2026-11-30T23:00:00.000Z");
	});

	test("traduce transferencia con destino y sin categoría", () => {
		const payload = toCreateTransactionPayload({
			...VALUES,
			type: "TRANSFER",
			destinationAccountId: "  acc_2  ",
			categoryId: "cat_1",
		});

		expect(payload).toEqual({
			type: "TRANSFER",
			accountId: "acc_1",
			destinationAccountId: "acc_2",
			amount: 1500000,
			occurredAt: "2024-12-31T05:00:00.000Z",
			description: "Compra de mercado",
			notes: "sin factura",
		});
		expect(payload).not.toHaveProperty("categoryId");
	});

	test("omite campos opcionales vacíos y destino/categoría que no aplican", () => {
		const payload = toCreateTransactionPayload({
			...VALUES,
			type: "INCOME",
			destinationAccountId: "acc_2",
			notes: "   ",
		});

		expect(payload).toEqual({
			type: "INCOME",
			accountId: "acc_1",
			categoryId: "cat_1",
			amount: 1500000,
			occurredAt: "2024-12-31T05:00:00.000Z",
			description: "Compra de mercado",
		});
		expect(payload).not.toHaveProperty("destinationAccountId");
	});

	test("incluye tags, idempotencia y estado cuando vienen definidos", () => {
		const payload = toCreateTransactionPayload({
			...VALUES,
			notes: "",
			tags: ["hogar", "mercado"],
			idempotencyKey: "  idem-1  ",
			status: "DRAFT",
		});

		expect(payload).toEqual({
			type: "EXPENSE",
			status: "DRAFT",
			accountId: "acc_1",
			categoryId: "cat_1",
			amount: 1500000,
			occurredAt: "2024-12-31T05:00:00.000Z",
			description: "Compra de mercado",
			tags: ["hogar", "mercado"],
			idempotencyKey: "idem-1",
		});
		expect(payload).not.toHaveProperty("notes");
	});

	test("no muta los valores del formulario", () => {
		const values = { ...VALUES };

		toCreateTransactionPayload(values);

		expect(values).toEqual(VALUES);
	});
});

describe("toUpdateDraftPayload", () => {
	test("arma el cuerpo parcial de PATCH sin tipo ni estado", () => {
		const payload = toUpdateDraftPayload(VALUES);

		expect(payload).toEqual({
			accountId: "acc_1",
			categoryId: "cat_1",
			amount: 1500000,
			occurredAt: "2024-12-31T05:00:00.000Z",
			description: "Compra de mercado",
			notes: "sin factura",
			tags: [],
		});
		expect(payload).not.toHaveProperty("type");
		expect(payload).not.toHaveProperty("status");
		expect(payload).not.toHaveProperty("idempotencyKey");
	});

	test("en transferencia envía destino y omite categoría", () => {
		const payload = toUpdateDraftPayload({
			...VALUES,
			type: "TRANSFER",
			destinationAccountId: "acc_2",
			categoryId: "cat_1",
			notes: "",
		});

		expect(payload).toEqual({
			accountId: "acc_1",
			destinationAccountId: "acc_2",
			amount: 1500000,
			occurredAt: "2024-12-31T05:00:00.000Z",
			description: "Compra de mercado",
			notes: null,
			tags: [],
		});
		expect(payload).not.toHaveProperty("categoryId");
	});

	test("envía null y arreglo vacío para poder limpiar notas y etiquetas", () => {
		const payload = toUpdateDraftPayload({
			...VALUES,
			notes: "   ",
			tags: [],
		});

		expect(payload.notes).toBeNull();
		expect(payload.tags).toEqual([]);
	});

	test("incluye tags cuando hay valores", () => {
		const payload = toUpdateDraftPayload({
			...VALUES,
			tags: ["hogar"],
		});

		expect(payload.tags).toEqual(["hogar"]);
	});
});

describe("toReverseTransactionPayload", () => {
	test("traduce motivo y omite idempotencia vacía", () => {
		const values: ReverseTransactionFormValues = {
			reason: "  Cargo duplicado  ",
		};

		expect(toReverseTransactionPayload(values)).toEqual({
			reason: "Cargo duplicado",
		});
	});

	test("incluye la clave de idempotencia cuando se envía", () => {
		expect(
			toReverseTransactionPayload({
				reason: "Cargo duplicado",
				idempotencyKey: "  rev-1  ",
			}),
		).toEqual({
			reason: "Cargo duplicado",
			idempotencyKey: "rev-1",
		});
	});
});

describe("toAdjustBalancePayload", () => {
	const VALUES_ADJUST: AdjustmentFormValues = {
		accountId: "acc_1",
		targetBalance: "-1.500.000",
		reason: "  Conciliación de efectivo  ",
		occurredAt: "2024-12-31",
	};

	test("traduce saldo objetivo negativo y motivo al contrato de adjust", () => {
		const payload = toAdjustBalancePayload(VALUES_ADJUST);

		expect(payload).toEqual({
			targetBalance: -1500000,
			reason: "Conciliación de efectivo",
			occurredAt: "2024-12-31T05:00:00.000Z",
		});
		expect(payload).not.toHaveProperty("accountId");
		expect(payload).not.toHaveProperty("notes");
	});

	test("conserva saldo objetivo cero y omite fecha e idempotencia vacías", () => {
		expect(
			toAdjustBalancePayload({
				...VALUES_ADJUST,
				targetBalance: "0",
				occurredAt: "",
				idempotencyKey: "   ",
			}),
		).toEqual({
			targetBalance: 0,
			reason: "Conciliación de efectivo",
		});
	});

	test("incluye idempotencia cuando se envía", () => {
		expect(
			toAdjustBalancePayload({
				...VALUES_ADJUST,
				idempotencyKey: "  adj-1  ",
			}),
		).toMatchObject({ idempotencyKey: "adj-1" });
	});
});

describe("toCreateCreditCardPurchasePayload (KAN-296)", () => {
	test("traduce la compra al contrato de /credit-card/purchase sin cuenta ni tipo", () => {
		const payload = toCreateCreditCardPurchasePayload(VALUES, "America/Bogota");

		expect(payload).toEqual({
			categoryId: "cat_1",
			amount: 1500000,
			occurredAt: "2024-12-31T05:00:00.000Z",
			description: "Compra de mercado",
			notes: "sin factura",
		});
		expect(payload).not.toHaveProperty("accountId");
		expect(payload).not.toHaveProperty("type");
		expect(payload).not.toHaveProperty("destinationAccountId");
	});

	test("omite notas e idempotencia vacías", () => {
		const payload = toCreateCreditCardPurchasePayload(
			{ ...VALUES, notes: "  ", idempotencyKey: "  " },
			"America/Bogota",
		);

		expect(payload).not.toHaveProperty("notes");
		expect(payload).not.toHaveProperty("idempotencyKey");
	});
});

describe("toCreateCreditCardPaymentPayload (KAN-296)", () => {
	const PAYMENT: CardPaymentFormValues = {
		cardId: "acc_3",
		sourceAccountId: "  acc_1  ",
		amount: "200.000",
		occurredAt: "2026-04-01",
		description: "  Pago tarjeta  ",
		notes: "  ",
		idempotencyKey: "",
	};

	test("traduce el pago al contrato de /credit-card/payment", () => {
		const payload = toCreateCreditCardPaymentPayload(PAYMENT, "America/Bogota");

		expect(payload).toEqual({
			sourceAccountId: "acc_1",
			amount: 200000,
			occurredAt: "2026-04-01T05:00:00.000Z",
			description: "Pago tarjeta",
		});
		expect(payload).not.toHaveProperty("cardId");
		expect(payload).not.toHaveProperty("notes");
	});
});
