// Prueba de aislamiento: estas peticiones fallan a propósito, así que MSW
// imprime `[MSW] Error` en stderr. Ese ruido es la señal de que la suite no
// tiene salida a la red, no un fallo del runner.
// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { apiUrl, close, listen } from "./server";

beforeAll(() => {
	listen();
});

afterAll(() => {
	close();
});

describe("aislamiento de red", () => {
	test("una petición a un host externo sin handler no sale a la red", async () => {
		await expect(fetch("https://example.com/")).rejects.toBeTruthy();
	});

	test("una petición sin handler en el origen del documento falla", async () => {
		await expect(fetch(apiUrl("/sin-handler"))).rejects.toBeTruthy();
	});
});
