// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

import { toastQueue } from "@/src/components/ui/toast";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { REGISTER_ENDPOINT } from "../services/register-service";
import { BUSY_REASON } from "../utils/constants";
import {
	type RegisterPayload,
	toRegisterPayload,
} from "../utils/register-payload";
import type { RegisterValues } from "../utils/validation";
import { RegisterForm } from "./register-form";

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: replaceMock, push: vi.fn(), refresh: vi.fn() }),
}));

/** Valores que pasan el schema: la red solo debe ver un cuerpo válido. */
const VALUES: RegisterValues = {
	fullName: "Ana Gómez",
	email: "ana@dominio.co",
	password: "Abcdefghij1!",
	confirmPassword: "Abcdefghij1!",
	acceptedTerms: true,
};

const SUCCESS_TOAST = "Cuenta creada correctamente";
const GENERIC_TOAST = "Error al registrar el usuario";
const NETWORK_MESSAGE =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";

type User = ReturnType<typeof userEvent.setup>;

/** Respuesta del backend que el test controla: nada duerme con temporizadores. */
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

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	// La cola es un singleton del módulo: sin esto un toast de un test
	// reaparecería en el siguiente al montar el proveedor.
	toastQueue.clear();
});

afterAll(() => {
	close();
});

async function fillValidForm(user: User): Promise<void> {
	await user.type(screen.getByLabelText("Nombre completo"), VALUES.fullName);
	await user.type(screen.getByLabelText("Correo"), VALUES.email);
	await user.type(screen.getByLabelText("Contraseña"), VALUES.password);
	await user.type(
		screen.getByLabelText("Confirmar contraseña"),
		VALUES.confirmPassword,
	);
	await user.click(
		screen.getByRole("checkbox", {
			name: "Acepto los términos y la política de datos",
		}),
	);
}

function submitButton(): HTMLElement {
	return screen.getByRole("button", { name: "Crear cuenta" });
}

function formElement(container: HTMLElement): HTMLFormElement {
	const form = container.querySelector("form");

	if (!(form instanceof HTMLFormElement)) {
		throw new Error("RegisterForm no renderizó un <form>.");
	}

	return form;
}

/** El aviso en línea y el toast dicen lo mismo: ambos son lo que ve la persona. */
async function announced(text: string): Promise<HTMLElement[]> {
	const nodes = await screen.findAllByText(text);

	expect(nodes.length).toBeGreaterThan(0);
	return nodes;
}

describe("RegisterForm", () => {
	test("registra con el cuerpo de toRegisterPayload y muestra el éxito", async () => {
		const bodies: RegisterPayload[] = [];
		let contentType: string | null = null;

		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), async ({ request }) => {
				contentType = request.headers.get("Content-Type");
				bodies.push((await request.json()) as RegisterPayload);
				return HttpResponse.json({ id: "acc_1" }, { status: 201 });
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<RegisterForm />);
		await fillValidForm(user);
		await user.click(submitButton());

		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(bodies).toEqual([toRegisterPayload(VALUES)]);
		expect(contentType).toContain("application/json");
		expect(await screen.findByText(SUCCESS_TOAST)).toBeVisible();
		// Éxito: el formulario queda limpio, listo para otra cuenta.
		expect(screen.getByLabelText("Nombre completo")).toHaveValue("");
		expect(screen.getByLabelText("Correo")).toHaveValue("");
		expect(screen.getByLabelText("Contraseña")).toHaveValue("");
	});

	test("pinta en su campo cada error de backend que la API reconoce", async () => {
		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), () =>
				HttpResponse.json(
					{
						errors: {
							email: "El correo ya está registrado.",
							password: "La contraseña es demasiado débil.",
						},
					},
					{ status: 422 },
				),
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<RegisterForm />);
		await fillValidForm(user);
		await user.click(submitButton());

		expect(
			await screen.findByText("El correo ya está registrado."),
		).toBeVisible();
		expect(screen.getByLabelText("Correo")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(screen.getByLabelText("Correo")).toHaveAccessibleDescription(
			"El correo ya está registrado.",
		);
		expect(screen.getByText("La contraseña es demasiado débil.")).toBeVisible();
		expect(screen.getByLabelText("Contraseña")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		// Sin mensaje general, el toast usa la frase de respaldo del formulario.
		expect(await screen.findByText(GENERIC_TOAST)).toBeVisible();
		expect(replaceMock).not.toHaveBeenCalled();
	});

	test("un error general del backend se anuncia sin marcar ningún campo", async () => {
		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), () =>
				HttpResponse.json(
					{ message: "Ya existe una cuenta con este correo." },
					{ status: 409 },
				),
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<RegisterForm />);
		await fillValidForm(user);
		await user.click(submitButton());

		const nodes = await announced("Ya existe una cuenta con este correo.");
		for (const node of nodes) {
			expect(node).toBeVisible();
		}
		expect(screen.getByLabelText("Correo")).toBeValid();
		expect(screen.getByLabelText("Contraseña")).toBeValid();
		expect(replaceMock).not.toHaveBeenCalled();
	});

	test("sin conexión intenta el registro y explica que falló la conexión", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.error();
			}),
		);

		// `networkMode: "always"` del hook: la petición sale aunque el navegador
		// se declare sin conexión, y es la red la que falla.
		vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
		expect(navigator.onLine).toBe(false);

		const user = userEvent.setup();
		renderWithProviders(<RegisterForm />);
		await fillValidForm(user);
		await user.click(submitButton());

		const nodes = await announced(NETWORK_MESSAGE);
		for (const node of nodes) {
			expect(node).toBeVisible();
		}
		expect(attempts).toBe(1);
		expect(replaceMock).not.toHaveBeenCalled();
	});

	test("un envío inválido no llega a la red", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json({ id: "acc_1" }, { status: 201 });
			}),
		);

		const user = userEvent.setup();
		const { container } = renderWithProviders(<RegisterForm />);
		fireEvent.submit(formElement(container));

		// La animación de entrada arranca el formulario en `opacity: 0` y
		// jest-dom no da por visible ningún descendiente hasta que termina.
		await waitFor(() => expect(formElement(container)).toBeVisible());

		expect(screen.getByText("Escribe tu nombre completo.")).toBeVisible();
		expect(
			screen.getByText("Debes aceptar los términos y la política de datos."),
		).toBeVisible();
		expect(attempts).toBe(0);

		// Control: el mismo envío del formulario, con datos válidos, sí pide.
		await fillValidForm(user);
		fireEvent.submit(formElement(container));

		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(attempts).toBe(1);
	});

	test("mientras hay una petición en vuelo un segundo envío no se dispara", async () => {
		const gate = deferred();
		let attempts = 0;

		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), async () => {
				attempts += 1;
				await gate.promise;
				return HttpResponse.json({ id: "acc_1" }, { status: 201 });
			}),
		);

		const user = userEvent.setup();
		const { container } = renderWithProviders(<RegisterForm />);
		await fillValidForm(user);
		await user.click(submitButton());

		const form = formElement(container);
		await waitFor(() => expect(form).toHaveAttribute("aria-busy", "true"));
		expect(submitButton()).toHaveAttribute("aria-disabled", "true");
		expect(screen.getByLabelText("Correo")).toBeDisabled();

		// El botón ya no dispara `submit`, así que se envía el formulario a mano
		// para ejercitar la guarda `if (isBusy) return` del componente.
		fireEvent.submit(form);
		expect(attempts).toBe(1);

		gate.release();
		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(attempts).toBe(1);
	});

	test("durante un reenvío los campos se deshabilitan y el motivo no se repite en el formulario", async () => {
		const gate = deferred();
		let attempts = 0;

		server.use(
			http.post(apiUrl(REGISTER_ENDPOINT), async () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{ message: "Revisa los datos e inténtalo de nuevo." },
						{ status: 400 },
					);
				}

				await gate.promise;
				return HttpResponse.json({ id: "acc_1" }, { status: 201 });
			}),
		);

		const user = userEvent.setup();
		const { container } = renderWithProviders(<RegisterForm />);
		await fillValidForm(user);
		await user.click(submitButton());

		await announced("Revisa los datos e inténtalo de nuevo.");

		await user.click(submitButton());

		// El motivo ya viajó en el aviso emergente de la primera respuesta: el
		// formulario no lo repite en línea, solo se deshabilita mientras envía.
		await waitFor(() => expect(attempts).toBe(2));
		expect(formElement(container)).toHaveAttribute("aria-busy", "true");
		expect(screen.getByLabelText("Correo")).toBeDisabled();
		expect(screen.queryByText(BUSY_REASON)).toBeNull();

		gate.release();
		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(attempts).toBe(2);
	});
});
