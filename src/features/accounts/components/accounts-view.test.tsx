// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor } from "@testing-library/react";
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
import AccountsView from "@/src/view/accounts-view";

import { ACCOUNTS_ENDPOINT } from "../services/account-service";
import type {
	Account,
	CreateAccountPayload,
	UpdateAccountPayload,
} from "../utils/types";

const ACCOUNT: Account = {
	id: "acc_1",
	workspaceId: "ws_1",
	ledgerAccountId: "led_1",
	name: "Ahorro principal",
	institution: "Bancolombia",
	type: "SAVINGS",
	nature: "ASSET",
	currency: "COP",
	initialBalance: 1000000,
	currentBalance: 1500000,
	openedAt: "2024-01-15T00:00:00.000Z",
	isActive: true,
	creditLimit: null,
	availableCredit: null,
	billingDay: null,
	paymentDueDay: null,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

const FOREIGN_CARD: Account = {
	...ACCOUNT,
	id: "acc_2",
	ledgerAccountId: "led_2",
	name: "Tarjeta viajera",
	institution: null,
	type: "CREDIT_CARD",
	nature: "LIABILITY",
	currency: "USD",
	initialBalance: -200000,
	currentBalance: -200000,
	isActive: false,
	creditLimit: 2000000,
	availableCredit: 1800000,
	billingDay: 15,
	paymentDueDay: 5,
};

const CREATED_ACCOUNT: Account = {
	...ACCOUNT,
	id: "acc_3",
	ledgerAccountId: "led_3",
	name: "Cuenta nueva",
	institution: "Banco XYZ",
	type: "CHECKING",
	currency: "COP",
	initialBalance: 1500000,
	currentBalance: 1500000,
};

const CREATED_BODY: CreateAccountPayload = {
	name: "Cuenta nueva",
	institution: "Banco XYZ",
	type: "CHECKING",
	currency: "COP",
	initialBalance: 1500000,
};

const UPDATED_BODY: UpdateAccountPayload = {
	name: "Ahorro editado",
	institution: "Bancolombia",
	isActive: true,
};

function listResponse(items: Account[]) {
	return HttpResponse.json({
		status: "success",
		data: {
			items,
			pagination: { total: items.length, limit: 10, offset: 0 },
		},
		message: "Cuentas obtenidas correctamente",
	});
}

function createdResponse(account: Account) {
	return HttpResponse.json(
		{
			status: "success",
			data: account,
			message: "Cuenta creada correctamente",
		},
		{ status: 201 },
	);
}

function updatedResponse(account: Account) {
	return HttpResponse.json({
		status: "success",
		data: account,
		message: "Cuenta actualizada correctamente",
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
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("AccountsView", () => {
	test("muestra el encabezado, las cuentas con saldo calculado y su tipo", async () => {
		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () =>
				listResponse([ACCOUNT, FOREIGN_CARD]),
			),
		);

		renderWithProviders(<AccountsView />);

		expect(
			screen.getByRole("heading", { level: 2, name: "Cuentas" }),
		).toBeVisible();
		expect(screen.getByRole("button", { name: "Nueva cuenta" })).toBeVisible();

		expect(await screen.findByText("Ahorro principal")).toBeVisible();
		expect(screen.getByText("Bancolombia")).toBeVisible();
		expect(screen.getByText("Ahorro")).toBeVisible();
		expect(screen.getByText("$1.500.000")).toBeVisible();
		expect(screen.getByText("Activa")).toBeVisible();

		expect(screen.getByText("Tarjeta viajera")).toBeVisible();
		expect(screen.getByText("Sin institución")).toBeVisible();
		expect(screen.getByText("Tarjeta de crédito")).toBeVisible();
		expect(screen.getByText("USD · dólar")).toBeVisible();
		expect(screen.getByText("Inactiva")).toBeVisible();
	});

	test("muestra el estado vacío con una acción para crear la primera cuenta", async () => {
		server.use(http.get(apiUrl(ACCOUNTS_ENDPOINT), () => listResponse([])));

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		expect(await screen.findByText("Aún no tienes cuentas")).toBeVisible();
		expect(
			screen.getByText(
				"Crea tu primera cuenta para empezar a seguir su saldo dentro del workspace.",
			),
		).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Crear mi primera cuenta" }),
		);

		expect(screen.getByLabelText("Nombre de la cuenta")).toBeVisible();
	});

	test("crea una cuenta con el cuerpo del contrato y refresca el listado", async () => {
		const items: Account[] = [];
		const bodies: CreateAccountPayload[] = [];

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () => listResponse(items)),
			http.post(apiUrl(ACCOUNTS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateAccountPayload);
				items.push(CREATED_ACCOUNT);
				return createdResponse(CREATED_ACCOUNT);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		await screen.findByText("Aún no tienes cuentas");
		await user.click(screen.getByRole("button", { name: "Nueva cuenta" }));

		await user.type(
			screen.getByLabelText("Nombre de la cuenta"),
			"Cuenta nueva",
		);
		await user.type(screen.getByLabelText("Institución"), "Banco XYZ");
		await user.click(screen.getByRole("button", { name: /Tipo/ }));
		await user.click(await screen.findByRole("option", { name: "Corriente" }));
		await user.type(screen.getByLabelText("Saldo inicial"), "1.500.000");
		await user.click(screen.getByRole("button", { name: "Crear cuenta" }));

		await waitFor(() => expect(bodies).toEqual([CREATED_BODY]));
		expect(
			await screen.findByText("Cuenta creada correctamente"),
		).toBeVisible();
		expect(await screen.findByText("Cuenta nueva")).toBeVisible();
		expect(screen.getByText("Corriente")).toBeVisible();
		expect(screen.getByText("$1.500.000")).toBeVisible();
		expect(screen.queryByLabelText("Nombre de la cuenta")).toBeNull();
	});

	test("un envío inválido muestra los errores y no llama a la API", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () => listResponse([])),
			http.post(apiUrl(ACCOUNTS_ENDPOINT), () => {
				attempts += 1;
				return createdResponse(CREATED_ACCOUNT);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		await screen.findByText("Aún no tienes cuentas");
		await user.click(screen.getByRole("button", { name: "Nueva cuenta" }));
		await user.click(screen.getByRole("button", { name: "Crear cuenta" }));

		expect(
			await screen.findByText("Escribe el nombre de la cuenta."),
		).toBeVisible();
		expect(attempts).toBe(0);

		await user.type(screen.getByLabelText("Saldo inicial"), "abc");
		await user.click(screen.getByRole("button", { name: "Crear cuenta" }));

		expect(
			await screen.findByText(
				"Escribe el saldo inicial como un número entero, por ejemplo 1.500.000.",
			),
		).toBeVisible();
		expect(attempts).toBe(0);
	});

	test("un 409 de nombre repetido se pinta en el campo sin cerrar el formulario", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () => listResponse([])),
			http.post(apiUrl(ACCOUNTS_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Ya existe una cuenta con ese nombre.",
					},
					{ status: 409 },
				);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		await screen.findByText("Aún no tienes cuentas");
		await user.click(screen.getByRole("button", { name: "Nueva cuenta" }));
		await user.type(
			screen.getByLabelText("Nombre de la cuenta"),
			"Ahorro principal",
		);
		await user.click(screen.getByRole("button", { name: "Crear cuenta" }));

		expect(
			await screen.findByText("Ya existe una cuenta con ese nombre."),
		).toBeVisible();
		expect(screen.getByLabelText("Nombre de la cuenta")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(screen.getByLabelText("Nombre de la cuenta")).toHaveValue(
			"Ahorro principal",
		);
		expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeVisible();
		expect(attempts).toBe(1);
	});

	test("edita una cuenta con PATCH parcial y refresca el listado", async () => {
		const items: Account[] = [ACCOUNT];
		const patches: Array<{ id: string; body: UpdateAccountPayload }> = [];

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () => listResponse(items)),
			http.patch(
				apiUrl(`${ACCOUNTS_ENDPOINT}/${ACCOUNT.id}`),
				async ({ request }) => {
					const body = (await request.json()) as UpdateAccountPayload;
					patches.push({ id: ACCOUNT.id, body });
					const updated = { ...ACCOUNT, ...body };
					items[0] = updated;
					return updatedResponse(updated);
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		await screen.findByText("Ahorro principal");
		await user.click(screen.getByRole("button", { name: "Editar" }));

		const nameInput = screen.getByLabelText("Nombre de la cuenta");
		expect(nameInput).toHaveValue("Ahorro principal");
		await user.clear(nameInput);
		await user.type(nameInput, "Ahorro editado");
		await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

		await waitFor(() =>
			expect(patches).toEqual([{ id: ACCOUNT.id, body: UPDATED_BODY }]),
		);
		expect(
			await screen.findByText("Cambios guardados correctamente"),
		).toBeVisible();
		expect(await screen.findByText("Ahorro editado")).toBeVisible();
		expect(screen.queryByLabelText("Nombre de la cuenta")).toBeNull();
	});

	test("muestra los campos, opciones y la nota del diseño (S4)", async () => {
		server.use(http.get(apiUrl(ACCOUNTS_ENDPOINT), () => listResponse([])));

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		await screen.findByText("Aún no tienes cuentas");
		await user.click(screen.getByRole("button", { name: "Nueva cuenta" }));

		expect(
			screen.getByText(
				"Registra una cuenta para seguir su saldo dentro del workspace.",
			),
		).toBeVisible();
		expect(screen.getByLabelText("Nombre de la cuenta")).toBeVisible();
		expect(screen.getByLabelText("Institución")).toBeVisible();
		expect(screen.getByLabelText("Saldo inicial")).toBeVisible();
		expect(screen.getByLabelText("Fecha de apertura")).toHaveAttribute(
			"placeholder",
			"AAAA-MM-DD",
		);
		expect(
			screen.getByText("Nombre e institución son obligatorios."),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: /Tipo/ }));
		for (const label of [
			"Ahorro",
			"Corriente",
			"Efectivo",
			"Billetera digital",
			"Tarjeta de crédito",
			"Inversión",
		]) {
			expect(await screen.findByRole("option", { name: label })).toBeVisible();
		}
		await user.click(
			screen.getByRole("option", { name: "Tarjeta de crédito" }),
		);

		expect(screen.getByLabelText("Cupo de crédito")).toBeVisible();
		expect(screen.getByLabelText("Día de facturación")).toBeVisible();
		expect(screen.getByLabelText("Día de pago")).toBeVisible();

		await user.click(screen.getByRole("button", { name: /Moneda/ }));
		for (const label of [
			"COP · peso colombiano",
			"USD · dólar",
			"EUR · euro",
		]) {
			expect(await screen.findByRole("option", { name: label })).toBeVisible();
		}
		await user.click(screen.getByRole("option", { name: "USD · dólar" }));

		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(screen.queryByLabelText("Nombre de la cuenta")).toBeNull();
	});

	test("muestra el error del listado y reintenta con refetch", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "No pudimos cargar las cuentas.",
						},
						{ status: 500 },
					);
				}

				return listResponse([ACCOUNT]);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		expect(
			await screen.findByText("No pudimos cargar las cuentas."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText("Ahorro principal")).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("pide cuentas inactivas y pagina con Anterior y Siguiente", async () => {
		const requests: URL[] = [];
		const page1 = Array.from({ length: 20 }, (_, index) => ({
			...ACCOUNT,
			id: `acc_${index + 1}`,
			ledgerAccountId: `led_${index + 1}`,
			name: `Cuenta ${index + 1}`,
		}));
		const page2 = [
			{
				...ACCOUNT,
				id: "acc_21",
				ledgerAccountId: "led_21",
				name: "Cuenta 21",
			},
		];

		server.use(
			http.get(apiUrl(ACCOUNTS_ENDPOINT), ({ request }) => {
				const url = new URL(request.url);
				requests.push(url);
				const offset = Number(url.searchParams.get("offset") ?? "0");
				return HttpResponse.json({
					status: "success",
					data: {
						items: offset === 0 ? page1 : page2,
						pagination: { total: 21, limit: 20, offset },
					},
					message: "Cuentas obtenidas correctamente",
				});
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<AccountsView />);

		expect(await screen.findByText("Cuenta 1")).toBeVisible();
		expect(requests[0]?.searchParams.get("includeInactive")).toBe("true");
		expect(requests[0]?.searchParams.get("limit")).toBe("20");
		expect(requests[0]?.searchParams.get("offset")).toBe("0");
		expect(screen.getByText("Mostrando 1–20 de 21 cuentas")).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Siguiente" }));
		expect(await screen.findByText("Cuenta 21")).toBeVisible();
		expect(requests.at(-1)?.searchParams.get("offset")).toBe("20");
		expect(screen.getByText("Mostrando 21–21 de 21 cuentas")).toBeVisible();
		expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
	});
});
