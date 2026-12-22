// `bun test` es el único ejecutor disponible sin instalar dependencias.
// @types/bun no está instalado (la tarea prohíbe añadir dependencias), así que
// las líneas de `bun:test` se quedan sin tipos.

// @ts-expect-error — bun:test no trae tipos en este repositorio.
import { beforeEach, describe, expect, mock, test } from "bun:test";

const postMock = mock(async () => ({ data: { status: "success" } }));

mock.module("@/src/services/http/client", () => ({
	httpClient: { post: postMock },
}));

const { REGISTER_ENDPOINT, loginAccount } = await import("./login-service");

const PAYLOAD = { email: "ana@dominio.co", password: "Abcdefghij1!" };

beforeEach(() => {
	postMock.mockClear();
});

describe("loginAccount", () => {
	test("envía las credenciales para que el navegador guarde la cookie de sesión", async () => {
		await loginAccount(PAYLOAD);

		expect(postMock).toHaveBeenCalledWith(REGISTER_ENDPOINT, PAYLOAD, {
			withCredentials: true,
		});
	});

	test("devuelve el cuerpo de éxito del backend", async () => {
		const response = await loginAccount(PAYLOAD);

		expect(response).toEqual({ status: "success" });
	});
});
