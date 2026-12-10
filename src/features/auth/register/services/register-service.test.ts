// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { isAxiosError } from "axios";
import { HttpResponse, http } from "msw";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";

import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import { toRegisterPayload } from "../utils/register-payload";
import type { RegisterValues } from "../utils/validation";
import { REGISTER_ENDPOINT, registerAccount } from "./register-service";

const VALUES: RegisterValues = {
	fullName: "Ana Gómez",
	email: "ana@dominio.co",
	password: "Abcdefghij1!",
	confirmPassword: "Abcdefghij1!",
	acceptedTerms: true,
};

const PAYLOAD = toRegisterPayload(VALUES);

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});

afterAll(() => {
	close();
});

describe("registerAccount", () => {
	test(`hace POST ${REGISTER_ENDPOINT} con el cuerpo del registro`, async () => {
		const requests: { method: string; path: string; body: unknown }[] = [];

		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), async ({ request }) => {
				requests.push({
					method: request.method,
					path: new URL(request.url).pathname,
					body: await request.json(),
				});
				return HttpResponse.json({ id: "acc_1" }, { status: 201 });
			}),
		);

		const response = await registerAccount(PAYLOAD);

		expect(requests).toEqual([
			{
				method: "POST",
				path: REGISTER_ENDPOINT,
				body: {
					displayName: VALUES.fullName,
					email: VALUES.email,
					password: VALUES.password,
				},
			},
		]);
		expect(response).toEqual({ id: "acc_1" });
	});

	test("deja pasar el error de axios sin traducirlo al formulario", async () => {
		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), () =>
				HttpResponse.json(
					{ errors: { email: "El correo ya está registrado." } },
					{ status: 409 },
				),
			),
		);

		const error = await registerAccount(PAYLOAD).catch((thrown: unknown) => {
			return thrown;
		});

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
		expect(error.response?.data).toEqual({
			errors: { email: "El correo ya está registrado." },
		});
	});
});
