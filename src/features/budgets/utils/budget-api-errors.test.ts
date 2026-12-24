import { describe, expect, test } from "vitest";

import {
	BUDGET_FALLBACK_MESSAGE,
	mapBudgetApiError,
	toBudgetApiError,
} from "./budget-api-errors";

const NETWORK =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";
const BAD_REQUEST =
	"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND = "No encontramos el recurso solicitado.";

describe("mapBudgetApiError", () => {
	test("toma el mensaje general de `message` o `error`", () => {
		expect(
			mapBudgetApiError({ message: "No pudimos guardar el presupuesto." })
				.message,
		).toBe("No pudimos guardar el presupuesto.");
		expect(
			mapBudgetApiError({ error: "El presupuesto no existe." }).message,
		).toBe("El presupuesto no existe.");
	});

	test("reparte `errors.fields` a cada campo con su primer mensaje", () => {
		const result = mapBudgetApiError({
			status: "error",
			data: null,
			message: "Revisa los datos.",
			errors: {
				code: "VALIDATION_ERROR",
				fields: {
					name: ["El nombre es obligatorio.", "Otro."],
					limitAmount: "El monto debe ser positivo.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
			limitAmount: "El monto debe ser positivo.",
		});
		expect(result.message).toBe("Revisa los datos.");
	});

	test("mapea snake_case y camelCase a los campos canónicos", () => {
		const result = mapBudgetApiError({
			errors: {
				fields: {
					category_id: "Categoría inválida.",
					period_type: "Periodo inválido.",
					start_date: "Inicio inválido.",
					end_date: "Fin inválido.",
					limit_amount: "Monto inválido.",
					rollover_enabled: "Arrastre inválido.",
					allow_negative_rollover: "Sobregiro inválido.",
					alert_thresholds: "Umbrales inválidos.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			categoryId: "Categoría inválida.",
			periodType: "Periodo inválido.",
			startDate: "Inicio inválido.",
			endDate: "Fin inválido.",
			limitAmount: "Monto inválido.",
			rolloverEnabled: "Arrastre inválido.",
			allowNegativeRollover: "Sobregiro inválido.",
			alertThresholds: "Umbrales inválidos.",
		});
	});

	test("mapea errores en arreglo con field, path y property", () => {
		const result = mapBudgetApiError({
			errors: {
				fields: [
					{ field: "categoryId", message: "La categoría es obligatoria." },
					{ path: "limitAmount", message: "El monto no es válido." },
					{ property: "startDate", message: "La fecha es obligatoria." },
				],
			},
		});

		expect(result.fieldErrors).toEqual({
			categoryId: "La categoría es obligatoria.",
			limitAmount: "El monto no es válido.",
			startDate: "La fecha es obligatoria.",
		});
		expect(result.message).toBeUndefined();
	});

	test("no filtra `errors.code` al aviso general", () => {
		const result = mapBudgetApiError({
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
		const result = mapBudgetApiError({
			errors: { fields: { nickname: "Ese apodo ya existe." } },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("nickname: Ese apodo ya existe.");
	});

	test("sin mensaje utilizable cae en un fallback del slice", () => {
		for (const body of [{}, null, undefined, { errors: {} }]) {
			const result = mapBudgetApiError(body);

			expect(result.fieldErrors).toEqual({});
			expect(result.message).toBe(BUDGET_FALLBACK_MESSAGE);
		}
	});
});

describe("toBudgetApiError · códigos del backend", () => {
	const CASES: Array<{
		code: string;
		status: number;
		fieldErrors: Record<string, string>;
		message: string | undefined;
	}> = [
		{
			code: "BUDGET_OVERLAP",
			status: 409,
			fieldErrors: {
				categoryId:
					"Ya existe un presupuesto para esta categoría en un periodo superpuesto.",
			},
			message: undefined,
		},
		{
			code: "BUDGET_ALREADY_CONSUMED",
			status: 409,
			fieldErrors: {
				limitAmount:
					"No puedes cambiar el monto de un presupuesto que ya registra consumo.",
			},
			message: undefined,
		},
		{
			code: "BUDGET_CATEGORY_INVALID",
			status: 400,
			fieldErrors: {
				categoryId:
					"Los presupuestos solo pueden vincularse a una categoría de gastos activa.",
			},
			message: undefined,
		},
		{
			code: "BUDGET_INVALID_CONFIG",
			status: 400,
			fieldErrors: {},
			message: "La configuración del presupuesto no es válida.",
		},
		{
			code: "BUDGET_NOT_FOUND",
			status: 404,
			fieldErrors: {},
			message: "No encontramos el presupuesto solicitado.",
		},
		{
			code: "BUDGET_PERIOD_NOT_ENDED",
			status: 409,
			fieldErrors: {},
			message:
				"Solo se puede cerrar un presupuesto cuando ha finalizado su periodo.",
		},
		{
			code: "NOTIFICATION_NOT_FOUND",
			status: 404,
			fieldErrors: {},
			message: "No encontramos la notificación solicitada.",
		},
		{
			code: "INVALID_NOTIFICATION_CONFIG",
			status: 400,
			fieldErrors: {},
			message: "La configuración de la alerta o notificación no es válida.",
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
		const result = toBudgetApiError({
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
		const result = toBudgetApiError({
			isAxiosError: true,
			response: {
				status: 400,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: {
						code: "VALIDATION_ERROR",
						fields: { name: "El nombre ya está en uso." },
					},
				},
			},
		});

		expect(result).toEqual({
			fieldErrors: { name: "El nombre ya está en uso." },
			message: BAD_REQUEST,
		});
	});
});

describe("toBudgetApiError · estados HTTP y red", () => {
	test("sin respuesta informa la conexión", () => {
		expect(
			toBudgetApiError({ isAxiosError: true, response: undefined }),
		).toEqual({ fieldErrors: {}, message: NETWORK });
	});

	test("401, 403 y 429 tienen mensaje propio en español", () => {
		const make = (status: number, data: unknown = {}) =>
			toBudgetApiError({
				isAxiosError: true,
				response: { status, data },
			});

		expect(make(401)).toEqual({
			fieldErrors: {},
			message: SESSION_EXPIRED,
		});
		expect(make(403)).toEqual({ fieldErrors: {}, message: FORBIDDEN });
		expect(make(429)).toEqual({
			fieldErrors: {},
			message: RATE_LIMITED,
		});
	});

	test("403 conserva los campos si el backend los envía", () => {
		const result = toBudgetApiError({
			isAxiosError: true,
			response: {
				status: 403,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: {
						code: "FORBIDDEN",
						fields: { categoryId: "No puedes usar esa categoría." },
					},
				},
			},
		});

		expect(result).toEqual({
			fieldErrors: { categoryId: "No puedes usar esa categoría." },
			message: undefined,
		});
	});

	test("400 sin cuerpo útil usa el mensaje de datos inválidos", () => {
		expect(
			toBudgetApiError({
				isAxiosError: true,
				response: { status: 400, data: {} },
			}),
		).toEqual({ fieldErrors: {}, message: BAD_REQUEST });
	});

	test("404 sin cuerpo útil usa el mensaje de no encontrado", () => {
		expect(
			toBudgetApiError({
				isAxiosError: true,
				response: { status: 404, data: {} },
			}),
		).toEqual({ fieldErrors: {}, message: NOT_FOUND });
	});

	test("un error que no es de axios usa su mensaje o cae en el fallback", () => {
		expect(toBudgetApiError(new Error("Fallo"))).toEqual({
			fieldErrors: {},
			message: "Fallo",
		});
		expect(toBudgetApiError("boom")).toEqual({
			fieldErrors: {},
			message: BUDGET_FALLBACK_MESSAGE,
		});
	});
});
