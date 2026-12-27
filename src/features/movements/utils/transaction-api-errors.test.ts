import { describe, expect, test } from "vitest";

import {
	mapTransactionApiError,
	TRANSACTION_FALLBACK_MESSAGE,
	toTransactionApiError,
} from "./transaction-api-errors";

const NETWORK =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";
const BAD_REQUEST =
	"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND = "No encontramos el recurso solicitado.";

describe("mapTransactionApiError", () => {
	test("toma el mensaje general de `message` o `error`", () => {
		expect(
			mapTransactionApiError({ message: "No pudimos guardar el movimiento." })
				.message,
		).toBe("No pudimos guardar el movimiento.");
		expect(
			mapTransactionApiError({ error: "El movimiento no existe." }).message,
		).toBe("El movimiento no existe.");
	});

	test("reparte `errors.fields` a cada campo con su primer mensaje", () => {
		const result = mapTransactionApiError({
			status: "error",
			data: null,
			message: "Revisa los datos.",
			errors: {
				code: "VALIDATION_ERROR",
				fields: {
					description: ["La descripción es obligatoria.", "Otro."],
					amount: "El monto debe ser positivo.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			description: "La descripción es obligatoria.",
			amount: "El monto debe ser positivo.",
		});
		expect(result.message).toBe("Revisa los datos.");
	});

	test("mapea snake_case y camelCase a los campos canónicos", () => {
		const result = mapTransactionApiError({
			errors: {
				fields: {
					account_id: "Cuenta inválida.",
					destination_account_id: "Destino inválido.",
					category_id: "Categoría inválida.",
					occurred_at: "Fecha inválida.",
					target_balance: "Saldo inválido.",
					parent_id: "Padre inválido.",
					is_active: "Estado inválido.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			accountId: "Cuenta inválida.",
			destinationAccountId: "Destino inválido.",
			categoryId: "Categoría inválida.",
			occurredAt: "Fecha inválida.",
			targetBalance: "Saldo inválido.",
			parentId: "Padre inválido.",
			isActive: "Estado inválido.",
		});
	});

	test("mapea errores en arreglo con field, path y property", () => {
		const result = mapTransactionApiError({
			errors: {
				fields: [
					{ field: "accountId", message: "La cuenta es obligatoria." },
					{ path: "amount", message: "El monto no es válido." },
					{ property: "reason", message: "El motivo es obligatorio." },
				],
			},
		});

		expect(result.fieldErrors).toEqual({
			accountId: "La cuenta es obligatoria.",
			amount: "El monto no es válido.",
			reason: "El motivo es obligatorio.",
		});
		expect(result.message).toBeUndefined();
	});

	test("no filtra `errors.code` al aviso general", () => {
		const result = mapTransactionApiError({
			errors: {
				code: "CONFLICT",
				fields: { description: "La descripción es obligatoria." },
			},
		});

		expect(result.fieldErrors).toEqual({
			description: "La descripción es obligatoria.",
		});
		expect(result.message).toBeUndefined();
	});

	test("un campo desconocido no se descarta: se suma al aviso general", () => {
		const result = mapTransactionApiError({
			errors: { fields: { nickname: "Ese apodo ya existe." } },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("nickname: Ese apodo ya existe.");
	});

	test("conserva el mensaje general aunque también haya campos", () => {
		const result = mapTransactionApiError({
			message: "Revisa los datos.",
			errors: {
				fields: {
					amount: "El monto no es válido.",
					extra: "No permitido.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({ amount: "El monto no es válido." });
		expect(result.message).toBe("Revisa los datos. extra: No permitido.");
	});

	test("sin mensaje utilizable cae en un fallback del slice", () => {
		for (const body of [{}, null, undefined, { errors: {} }]) {
			const result = mapTransactionApiError(body);

			expect(result.fieldErrors).toEqual({});
			expect(result.message).toBe(TRANSACTION_FALLBACK_MESSAGE);
		}
	});
});

describe("toTransactionApiError · códigos del backend", () => {
	const CASES: Array<{
		code: string;
		status: number;
		fieldErrors: Record<string, string>;
		message: string | undefined;
	}> = [
		{
			code: "SAME_ACCOUNT_TRANSFER",
			status: 400,
			fieldErrors: {
				destinationAccountId:
					"La cuenta de origen y la de destino no pueden ser la misma.",
			},
			message: undefined,
		},
		{
			code: "CATEGORY_TYPE_MISMATCH",
			status: 400,
			fieldErrors: {},
			message: "La categoría no corresponde al tipo seleccionado.",
		},
		{
			code: "CURRENCY_MISMATCH",
			status: 400,
			fieldErrors: {
				destinationAccountId:
					"Las cuentas de origen y destino deben usar la misma moneda.",
			},
			message: undefined,
		},
		{
			code: "INVALID_ACCOUNT_CONFIG",
			status: 400,
			fieldErrors: {
				accountId:
					"La cuenta seleccionada no está configurada para este tipo de movimiento.",
			},
			message: undefined,
		},
		{
			code: "INVALID_MONEY_AMOUNT",
			status: 400,
			fieldErrors: {
				amount: "Escribe un monto válido mayor que cero.",
			},
			message: undefined,
		},
		{
			code: "VALIDATION_ERROR",
			status: 400,
			fieldErrors: {},
			message: BAD_REQUEST,
		},
		{
			code: "ACCOUNT_FORBIDDEN",
			status: 403,
			fieldErrors: {
				accountId: "No tienes permiso para usar esta cuenta en este espacio.",
			},
			message: undefined,
		},
		{
			code: "CATEGORY_NOT_FOUND",
			status: 404,
			fieldErrors: {},
			message: "No encontramos la categoría seleccionada.",
		},
		{
			code: "ACCOUNT_INACTIVE",
			status: 409,
			fieldErrors: {
				accountId: "La cuenta seleccionada está inactiva.",
			},
			message: undefined,
		},
		{
			code: "CATEGORY_INACTIVE",
			status: 409,
			fieldErrors: {
				categoryId: "La categoría seleccionada está inactiva.",
			},
			message: undefined,
		},
		{
			code: "TRANSACTION_NOT_FOUND",
			status: 404,
			fieldErrors: {},
			message: "No encontramos el movimiento solicitado.",
		},
		{
			code: "TRANSACTION_IMMUTABLE",
			status: 409,
			fieldErrors: {},
			message: "Solo los borradores se pueden editar o descartar.",
		},
		{
			code: "INVALID_TRANSACTION_TRANSITION",
			status: 409,
			fieldErrors: {},
			message: "El movimiento no admite esa operación en su estado actual.",
		},
		{
			code: "TRANSACTION_ALREADY_REVERSED",
			status: 409,
			fieldErrors: {},
			message: "El movimiento ya fue revertido.",
		},
		{
			code: "ZERO_ADJUSTMENT_DELTA",
			status: 400,
			fieldErrors: {
				targetBalance: "El saldo objetivo debe ser distinto del saldo actual.",
			},
			message: undefined,
		},
		{
			code: "CATEGORY_NAME_TAKEN",
			status: 409,
			fieldErrors: { name: "Ya existe una categoría con ese nombre." },
			message: undefined,
		},
		{
			code: "CATEGORY_CYCLE_DETECTED",
			status: 400,
			fieldErrors: {
				parentId: "No puedes mover una categoría dentro de su propia rama.",
			},
			message: undefined,
		},
	];

	test.each(CASES)("traduce $code con su mensaje en español", ({
		code,
		status,
		fieldErrors,
		message,
	}) => {
		const result = toTransactionApiError({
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
		const result = toTransactionApiError({
			isAxiosError: true,
			response: {
				status: 400,
				data: {
					message: "Revisa el monto.",
					errors: {
						code: "INVALID_MONEY_AMOUNT",
						fields: { amount: "El monto no puede ser negativo." },
					},
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			amount: "El monto no puede ser negativo.",
		});
		expect(result.message).toBe("Revisa el monto.");
	});
});

describe("toTransactionApiError · códigos de adjuntos", () => {
	const CASES: Array<{ code: string; status: number; message: string }> = [
		{
			code: "FILE_TOO_LARGE",
			status: 422,
			message: "El archivo supera el tamaño máximo permitido.",
		},
		{
			code: "UNSUPPORTED_FILE_TYPE",
			status: 422,
			message: "El tipo de archivo no está permitido.",
		},
		{
			code: "INVALID_FILE_CONTENT",
			status: 422,
			message: "El contenido del archivo no es válido.",
		},
		{
			code: "MALICIOUS_FILE_DETECTED",
			status: 422,
			message:
				"El archivo contiene contenido potencialmente peligroso y no se puede subir.",
		},
		{
			code: "ATTACHMENT_NOT_FOUND",
			status: 404,
			message: "No encontramos el adjunto solicitado.",
		},
		{
			code: "ATTACHMENT_LIMIT_EXCEEDED",
			status: 422,
			message: "Alcanzaste el máximo de 5 adjuntos para este movimiento.",
		},
		{
			code: "ATTACHMENT_UPLOAD_EXPIRED",
			status: 410,
			message: "La subida del archivo expiró. Inténtalo de nuevo.",
		},
		{
			code: "ATTACHMENT_NOT_ALLOWED_FOR_TRANSACTION",
			status: 422,
			message: "Este movimiento no admite adjuntos.",
		},
		{
			code: "ATTACHMENT_TRANSACTION_REVERSED",
			status: 409,
			message:
				"El movimiento está revertido y sus adjuntos son de solo lectura.",
		},
		{
			code: "OBJECT_STORAGE_NOT_CONFIGURED",
			status: 503,
			message: "El almacenamiento de archivos no está disponible.",
		},
		{
			code: "OBJECT_STORAGE_ERROR",
			status: 502,
			message: "No pudimos guardar el archivo. Inténtalo de nuevo.",
		},
	];

	test.each(CASES)("traduce $code con su mensaje en español", ({
		code,
		status,
		message,
	}) => {
		const result = toTransactionApiError({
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

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(message);
	});
});

describe("toTransactionApiError · códigos de tarjeta de crédito", () => {
	const CASES: Array<{
		code: string;
		status: number;
		fieldErrors: Record<string, string>;
		message: string | undefined;
	}> = [
		{
			code: "CREDIT_LIMIT_EXCEEDED",
			status: 409,
			fieldErrors: {
				amount: "La compra supera el cupo disponible de la tarjeta.",
			},
			message: undefined,
		},
		{
			code: "CREDIT_PAYMENT_EXCEEDS_DEBT",
			status: 409,
			fieldErrors: {
				amount: "El pago no puede superar la deuda actual de la tarjeta.",
			},
			message: undefined,
		},
		{
			code: "NOT_A_CREDIT_CARD",
			status: 400,
			fieldErrors: {},
			message: "La cuenta indicada no es una tarjeta de crédito.",
		},
		{
			code: "CREDIT_CARD_SOURCE_NOT_ALLOWED",
			status: 400,
			fieldErrors: {
				sourceAccountId:
					"La cuenta de origen no puede ser una tarjeta de crédito.",
			},
			message: undefined,
		},
	];

	test.each(CASES)("traduce $code en español", ({
		code,
		status,
		fieldErrors,
		message,
	}) => {
		const result = toTransactionApiError({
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
});

describe("toTransactionApiError · estados HTTP", () => {
	test("un 400 sin mensaje del backend explica qué revisar", () => {
		const result = toTransactionApiError({
			isAxiosError: true,
			response: { status: 400, data: {} },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(BAD_REQUEST);
	});

	test("un 404 sin mensaje del backend explica que no se encontró", () => {
		const result = toTransactionApiError({
			isAxiosError: true,
			response: { status: 404, data: {} },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(NOT_FOUND);
	});

	test("un 401 pide iniciar sesión de nuevo", () => {
		const result = toTransactionApiError({
			isAxiosError: true,
			response: { status: 401, data: { message: "No autorizado" } },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(SESSION_EXPIRED);
	});

	test("un 403 sin campos explica que falta permiso en el espacio", () => {
		const result = toTransactionApiError({
			isAxiosError: true,
			response: { status: 403, data: { message: "Prohibido" } },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(FORBIDDEN);
	});

	test("un 403 ACCOUNT_FORBIDDEN se queda en el campo de la cuenta", () => {
		const result = toTransactionApiError({
			isAxiosError: true,
			response: {
				status: 403,
				data: {
					errors: { code: "ACCOUNT_FORBIDDEN", fields: null },
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			accountId: "No tienes permiso para usar esta cuenta en este espacio.",
		});
		expect(result.message).toBeUndefined();
	});

	test("un 429 pide esperar antes de reintentar", () => {
		const result = toTransactionApiError({
			isAxiosError: true,
			response: { status: 429, data: {} },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(RATE_LIMITED);
	});

	test("sin respuesta del servidor explica que falló la conexión", () => {
		const result = toTransactionApiError({
			isAxiosError: true,
			response: undefined,
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(NETWORK);
	});

	test("un error lanzado por el cliente conserva su mensaje", () => {
		const result = toTransactionApiError(
			new Error("Falta la variable NEXT_PUBLIC_API_URL."),
		);

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("Falta la variable NEXT_PUBLIC_API_URL.");
	});
});
