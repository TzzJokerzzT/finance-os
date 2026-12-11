// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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
import { createTestQueryClient } from "@/src/test/render";

import { REGISTER_ENDPOINT } from "../services/register-service";
import { toRegisterPayload } from "../utils/register-payload";
import type { RegisterValues } from "../utils/validation";
import { useRegister } from "./use-register";

const VALUES: RegisterValues = {
	fullName: "Ana Gómez",
	email: "ana@dominio.co",
	password: "Abcdefghij1!",
	confirmPassword: "Abcdefghij1!",
	acceptedTerms: true,
};

const PAYLOAD = toRegisterPayload(VALUES);

const NETWORK_MESSAGE =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";

function deferred(): { promise: Promise<void>; release: () => void } {
	let release = () => {
		// Se reemplaza cuando la promesa se construye.
	};
	const promise = new Promise<void>((resolve) => {
		release = () => {
			resolve();
		};
	});

	return { promise, release };
}

/**
 * El hook solo necesita la caché de TanStack Query. El cliente se crea una vez
 * por test para que la mutación no comparta estado entre casos.
 */
function renderRegisterHook() {
	const queryClient = createTestQueryClient();

	return renderHook(() => useRegister(), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
}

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

describe("useRegister", () => {
	test("enciende la bandera de envío mientras la petición está en vuelo", async () => {
		const gate = deferred();
		let attempts = 0;

		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), async () => {
				attempts += 1;
				await gate.promise;
				return HttpResponse.json({ id: "acc_1" }, { status: 201 });
			}),
		);

		const { result } = renderRegisterHook();

		expect(result.current.isPending).toBe(false);

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isPending).toBe(true));
		expect(result.current.isSuccess).toBe(false);
		expect(attempts).toBe(1);

		gate.release();

		await waitFor(() => expect(result.current.isPending).toBe(false));
		expect(result.current.isSuccess).toBe(true);
		expect(result.current.data).toEqual({ id: "acc_1" });
		expect(attempts).toBe(1);
	});

	test("normaliza el error del backend a fieldErrors y message", async () => {
		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), () =>
				HttpResponse.json(
					{
						message: "Revisa los datos: el correo ya está registrado.",
						errors: { email: "El correo ya está registrado." },
					},
					{ status: 409 },
				),
			),
		);

		const { result } = renderRegisterHook();

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error).toEqual({
			fieldErrors: { email: "El correo ya está registrado." },
			message: "Revisa los datos: el correo ya está registrado.",
		});
	});

	test("un fallo de red llega con el aviso de conexión", async () => {
		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), () => HttpResponse.error()),
		);

		const { result } = renderRegisterHook();

		act(() => {
			result.current.mutate(PAYLOAD);
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: NETWORK_MESSAGE,
		});
		expect(result.current.isPending).toBe(false);
	});
});
