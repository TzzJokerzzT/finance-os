import { describe, expect, test } from "vitest";

import {
	DEBT_FALLBACK_MESSAGE,
	mapDebtApiError,
	toDebtApiError,
} from "./debt-api-errors";

const NETWORK =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";
const BAD_REQUEST =
	"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND = "No encontramos el recurso solicitado.";

describe("mapDebtApiError", () => {
	test("toma el mensaje general de `message` o `error`", () => {
		expect(
			mapDebtApiError({ message: "No pudimos guardar la deuda." }).message,
		).toBe("No pudimos guardar la deuda.");
		expect(mapDebtApiError({ error: "La deuda no existe." }).message).toBe(
			"La deuda no existe.",
		);
	});

	test("reparte `errors.fields` a cada campo con su primer mensaje", () => {
		const result = mapDebtApiError({
			status: "error",
			data: null,
			message: "Revisa los datos.",
			errors: {
				code: "VALIDATION_ERROR",
				fields: {
					name: ["El nombre es obligatorio.", "Otro."],
					creditor: "El acreedor es obligatorio.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
			creditor: "El acreedor es obligatorio.",
		});
		expect(result.message).toBe("Revisa los datos.");
	});

	test("mapea snake_case y camelCase a los campos canónicos", () => {
		const result = mapDebtApiError({
			errors: {
				fields: {
					initial_principal: "Capital inválido.",
					annual_rate_bps: "Tasa inválida.",
					interest_method: "Método inválido.",
					installment_amount: "Cuota inválida.",
					total_installments: "Cuotas inválidas.",
					start_date: "Inicio inválido.",
					next_due_date: "Vencimiento inválido.",
					source_account_id: "Cuenta inválida.",
					principal_amount: "Capital del pago inválido.",
					insurance_amount: "Seguro inválido.",
					fees_amount: "Comisiones inválidas.",
					occurred_at: "Fecha inválida.",
					one_time_extra_amount: "Abono único inválido.",
					recurring_extra_amount: "Abono recurrente inválido.",
					apply_at_installment: "Cuota de aplicación inválida.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			initialPrincipal: "Capital inválido.",
			annualRateBps: "Tasa inválida.",
			interestMethod: "Método inválido.",
			installmentAmount: "Cuota inválida.",
			totalInstallments: "Cuotas inválidas.",
			startDate: "Inicio inválido.",
			nextDueDate: "Vencimiento inválido.",
			sourceAccountId: "Cuenta inválida.",
			principalAmount: "Capital del pago inválido.",
			insuranceAmount: "Seguro inválido.",
			feesAmount: "Comisiones inválidas.",
			occurredAt: "Fecha inválida.",
			oneTimeExtraAmount: "Abono único inválido.",
			recurringExtraAmount: "Abono recurrente inválido.",
			applyAtInstallment: "Cuota de aplicación inválida.",
		});
	});

	test("mapea errores en arreglo con field, path y property", () => {
		const result = mapDebtApiError({
			errors: {
				fields: [
					{ field: "creditor", message: "El acreedor es obligatorio." },
					{ path: "principalAmount", message: "El capital no es válido." },
					{ property: "startDate", message: "La fecha es obligatoria." },
				],
			},
		});

		expect(result.fieldErrors).toEqual({
			creditor: "El acreedor es obligatorio.",
			principalAmount: "El capital no es válido.",
			startDate: "La fecha es obligatoria.",
		});
		expect(result.message).toBeUndefined();
	});

	test("no filtra `errors.code` al aviso general", () => {
		const result = mapDebtApiError({
			errors: {
				code: "CONFLICT",
				fields: { name: "El nombre es obligatorio." },
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
		});
		expect(result.message).toBeUndefined();
	});

	test("un campo desconocido no se descarta: se suma al aviso general", () => {
		const result = mapDebtApiError({
			errors: { fields: { nickname: "Ese alias ya existe." } },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("nickname: Ese alias ya existe.");
	});

	test("sin mensaje utilizable cae en un fallback del slice", () => {
		for (const body of [{}, null, undefined, { errors: {} }]) {
			const result = mapDebtApiError(body);

			expect(result.fieldErrors).toEqual({});
			expect(result.message).toBe(DEBT_FALLBACK_MESSAGE);
		}
	});
});

describe("toDebtApiError · códigos del backend", () => {
	const CASES: Array<{
		code: string;
		status: number;
		fieldErrors: Record<string, string>;
		message: string | undefined;
	}> = [
		{
			code: "DEBT_NOT_FOUND",
			status: 404,
			fieldErrors: {},
			message: "No encontramos la deuda solicitada.",
		},
		{
			code: "DEBT_INVALID_CONFIG",
			status: 400,
			fieldErrors: {},
			message: "La configuración de la deuda no es válida.",
		},
		{
			code: "DEBT_PAYMENT_BREAKDOWN_INVALID",
			status: 400,
			fieldErrors: {
				principalAmount:
					"El desglose del pago no es válido: el total debe ser mayor que cero.",
			},
			message: undefined,
		},
		{
			code: "DEBT_PAYMENT_EXCEEDS_PRINCIPAL",
			status: 409,
			fieldErrors: {
				principalAmount:
					"El capital del pago no puede superar el saldo pendiente de la deuda.",
			},
			message: undefined,
		},
		{
			code: "DEBT_NOT_ACTIVE",
			status: 409,
			fieldErrors: {},
			message: "La deuda no está activa, por lo que no admite pagos.",
		},
		{
			code: "ACCOUNT_INACTIVE",
			status: 409,
			fieldErrors: { sourceAccountId: "La cuenta seleccionada está inactiva." },
			message: undefined,
		},
		{
			code: "ACCOUNT_FORBIDDEN",
			status: 403,
			fieldErrors: {
				sourceAccountId:
					"No tienes permiso para usar esta cuenta en este espacio.",
			},
			message: undefined,
		},
		{
			code: "CURRENCY_MISMATCH",
			status: 400,
			fieldErrors: {
				sourceAccountId:
					"La cuenta de origen debe usar la misma moneda que la deuda.",
			},
			message: undefined,
		},
		{
			code: "INVALID_MONEY_AMOUNT",
			status: 400,
			fieldErrors: {},
			message:
				"Los montos del pago no son válidos. Escribe cantidades enteras mayores o iguales a cero.",
		},
		{
			code: "VALIDATION_ERROR",
			status: 400,
			fieldErrors: {},
			message: BAD_REQUEST,
		},
	];

	test.each(CASES)("traduce $code con su mensaje en español", ({
		code,
		status,
		fieldErrors,
		message,
	}) => {
		const result = toDebtApiError({
			isAxiosError: true,
			response: {
				status,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: { code, fields: null },
				},
			},
		});

		expect(result.fieldErrors).toEqual(fieldErrors);
		expect(result.message).toBe(message);
	});

	test("los campos explícitos del backend tienen prioridad sobre el código", () => {
		const result = toDebtApiError({
			isAxiosError: true,
			response: {
				status: 400,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: {
						code: "DEBT_PAYMENT_BREAKDOWN_INVALID",
						fields: { principalAmount: "El capital del pago es obligatorio." },
					},
				},
			},
		});

		expect(result).toEqual({
			fieldErrors: { principalAmount: "El capital del pago es obligatorio." },
			message: undefined,
		});
	});
});

describe("toDebtApiError · estados HTTP y red", () => {
	test("sin respuesta informa la conexión", () => {
		expect(toDebtApiError({ isAxiosError: true, response: undefined })).toEqual(
			{ fieldErrors: {}, message: NETWORK },
		);
	});

	test("401, 403 y 429 tienen mensaje propio en español", () => {
		const make = (status: number, data: unknown = {}) =>
			toDebtApiError({
				isAxiosError: true,
				response: { status, data },
			});

		expect(make(401)).toEqual({ fieldErrors: {}, message: SESSION_EXPIRED });
		expect(make(403)).toEqual({ fieldErrors: {}, message: FORBIDDEN });
		expect(make(429)).toEqual({ fieldErrors: {}, message: RATE_LIMITED });
	});

	test("403 conserva los campos si el backend los envía", () => {
		const result = toDebtApiError({
			isAxiosError: true,
			response: {
				status: 403,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: {
						code: "FORBIDDEN",
						fields: { sourceAccountId: "No puedes usar esa cuenta." },
					},
				},
			},
		});

		expect(result).toEqual({
			fieldErrors: { sourceAccountId: "No puedes usar esa cuenta." },
			message: undefined,
		});
	});

	test("400 sin cuerpo útil usa el mensaje de datos inválidos", () => {
		expect(
			toDebtApiError({
				isAxiosError: true,
				response: { status: 400, data: {} },
			}),
		).toEqual({ fieldErrors: {}, message: BAD_REQUEST });
	});

	test("404 sin cuerpo útil usa el mensaje de no encontrado", () => {
		expect(
			toDebtApiError({
				isAxiosError: true,
				response: { status: 404, data: {} },
			}),
		).toEqual({ fieldErrors: {}, message: NOT_FOUND });
	});

	test("un error que no es de axios usa su mensaje o cae en el fallback", () => {
		expect(toDebtApiError(new Error("Fallo"))).toEqual({
			fieldErrors: {},
			message: "Fallo",
		});
		expect(toDebtApiError("boom")).toEqual({
			fieldErrors: {},
			message: DEBT_FALLBACK_MESSAGE,
		});
	});
});
