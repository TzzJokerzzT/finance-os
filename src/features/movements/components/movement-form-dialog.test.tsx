// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { useState } from "react";
import type { QueryClient } from "@tanstack/react-query";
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
import { accountsListQueryKey } from "@/src/features/accounts/hooks/use-accounts";
import { ACCOUNTS_ENDPOINT } from "@/src/features/accounts/services/account-service";
import type { Account } from "@/src/features/accounts/utils/types";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { categoriesListQueryKey } from "../hooks/use-categories";
import { transactionsListQueryKey } from "../hooks/use-transactions";
import { CATEGORIES_ENDPOINT } from "../services/category-service";
import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import { TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import type {
	CategoryTreeNode,
	Transaction,
	UpdateDraftPayload,
} from "../utils/types";
import {
	MovementFormDialog,
	OVERDRAFT_WARNING_ENABLED,
} from "./movement-form-dialog";

const ACCOUNT_SAVINGS: Account = {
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

const ACCOUNT_CHECKING: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_2",
	ledgerAccountId: "led_2",
	name: "Cuenta corriente",
	institution: "Banco XYZ",
	type: "CHECKING",
	currentBalance: 300000,
};

const ACCOUNT_CREDIT_CARD: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_3",
	ledgerAccountId: "led_3",
	name: "Tarjeta viajera",
	type: "CREDIT_CARD",
	nature: "LIABILITY",
	currentBalance: -200000,
	creditLimit: 2000000,
	availableCredit: 1800000,
};

const ACCOUNT_INACTIVE: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_4",
	ledgerAccountId: "led_4",
	name: "Cuenta vieja",
	isActive: false,
};

const ACCOUNTS = [
	ACCOUNT_SAVINGS,
	ACCOUNT_CHECKING,
	ACCOUNT_CREDIT_CARD,
	ACCOUNT_INACTIVE,
];

function category(
	id: string,
	name: string,
	type: "INCOME" | "EXPENSE",
	parentId: string | null,
	children: CategoryTreeNode[] = [],
): CategoryTreeNode {
	return {
		id,
		workspaceId: "ws_1",
		parentId,
		ledgerAccountId: `led_${id}`,
		name,
		type,
		isSystem: false,
		isActive: true,
		createdAt: "2024-01-15T10:00:00.000Z",
		updatedAt: "2024-01-15T10:00:00.000Z",
		children,
	};
}

const EXPENSE_TREE: CategoryTreeNode[] = [
	category("cat_food", "Alimentación", "EXPENSE", null, [
		category("cat_market", "Mercado", "EXPENSE", "cat_food"),
	]),
	category("cat_transport", "Transporte", "EXPENSE", null),
];

const INCOME_TREE: CategoryTreeNode[] = [
	category("cat_salary", "Salario", "INCOME", null),
	category("cat_freelance", "Freelance", "INCOME", null),
];

function flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
	return nodes.flatMap((node) => [node, ...flattenTree(node.children)]);
}

function accountsResponse() {
	return HttpResponse.json({
		status: "success",
		data: {
			items: ACCOUNTS,
			pagination: {
				total: ACCOUNTS.length,
				limit: 100,
				offset: 0,
			},
		},
		message: "Cuentas obtenidas correctamente",
	});
}

function categoriesResponse(type: string | null) {
	const tree = type === "INCOME" ? INCOME_TREE : EXPENSE_TREE;

	return HttpResponse.json({
		status: "success",
		data: {
			items: flattenTree(tree),
			tree,
		},
		message: "Categorías obtenidas correctamente",
	});
}

function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
	return { ...TRANSACTION_FIXTURE, ...overrides };
}

function mockCommonHandlers(transactions: Transaction[] = []) {
	server.use(
		http.get(apiUrl(ACCOUNTS_ENDPOINT), () => accountsResponse()),
		http.get(apiUrl(CATEGORIES_ENDPOINT), ({ request }) => {
			const type = new URL(request.url).searchParams.get("type");
			return categoriesResponse(type);
		}),
		http.get(apiUrl(TRANSACTIONS_ENDPOINT), () =>
			HttpResponse.json({
				status: "success",
				data: { items: transactions, nextCursor: null },
				message: "Movimientos obtenidos correctamente",
			}),
		),
	);
}

function DialogHarness({
	defaultType,
	draft,
	onSaved,
}: {
	defaultType?:
		| "INCOME"
		| "EXPENSE"
		| "TRANSFER"
		| "ADJUSTMENT"
		| "CARD_PAYMENT";
	draft?: Transaction | null;
	onSaved?: () => void;
}) {
	const [open, setOpen] = useState(true);

	return (
		<MovementFormDialog
			open={open}
			onOpenChange={setOpen}
			defaultType={defaultType}
			draft={draft}
			onSaved={onSaved}
		/>
	);
}

async function waitForCatalog(
	queryClient: QueryClient,
	categoryType: "INCOME" | "EXPENSE" = "EXPENSE",
) {
	await waitFor(() => {
		expect(
			queryClient.getQueryData(
				accountsListQueryKey({ includeInactive: false, limit: 100 }),
			),
		).toBeTruthy();
		expect(
			queryClient.getQueryData(categoriesListQueryKey({ type: categoryType })),
		).toBeTruthy();
		expect(
			queryClient.getQueryData(
				transactionsListQueryKey({ type: "EXPENSE", limit: 100 }),
			),
		).toBeTruthy();
	});
}

async function fillDate(
	user: ReturnType<typeof userEvent.setup>,
	value: string,
) {
	const dateInput = screen.getByLabelText("Fecha");
	await user.clear(dateInput);
	await user.type(dateInput, value);
}

async function selectOption(
	user: ReturnType<typeof userEvent.setup>,
	buttonName: RegExp,
	optionName: string | RegExp,
) {
	await user.click(screen.getByRole("button", { name: buttonName }));
	await user.click(await screen.findByRole("option", { name: optionName }));
}

async function fillIncomeForm(user: ReturnType<typeof userEvent.setup>) {
	await selectOption(user, /Cuenta/, "Ahorro principal");
	await selectOption(user, /Categoría/, /Salario/);
	await user.type(screen.getByLabelText("Monto"), "1.500.000");
	await fillDate(user, "2024-01-15");
	await user.type(screen.getByLabelText("Descripción"), "Salario de enero");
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

describe("MovementFormDialog", () => {
	test("un ingreso válido envía el cuerpo exacto, muestra el toast y avisa onSaved", async () => {
		const bodies: unknown[] = [];
		const onSaved = vi.fn();

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), async ({ request }) => {
				bodies.push(await request.json());
				return HttpResponse.json(
					{
						status: "success",
						data: makeTransaction({
							type: "INCOME",
							categoryId: "cat_salary",
						}),
						message: "Movimiento creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness onSaved={onSaved} />,
		);
		await waitForCatalog(queryClient, "INCOME");

		expect(
			screen.getByRole("heading", { name: "Nuevo movimiento" }),
		).toBeVisible();
		expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
			"Ingreso",
			"Gasto",
			"Transferencia",
			"Ajuste",
			"Pagar tarjeta",
		]);
		expect(
			screen.getByText(
				"Un ingreso suma al saldo de la cuenta elegida y se registra en Salario o Freelance.",
			),
		).toBeVisible();

		await fillIncomeForm(user);
		await user.type(screen.getByLabelText("Nota"), "Bonificación");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					type: "INCOME",
					accountId: "acc_1",
					categoryId: "cat_salary",
					amount: 1500000,
					occurredAt: "2024-01-15T05:00:00.000Z",
					description: "Salario de enero",
					notes: "Bonificación",
				},
			]),
		);
		expect(
			await screen.findByText("Movimiento creado correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
	});

	test("un ingreso incompleto muestra la validación de cliente y no llama a la API", async () => {
		let attempts = 0;

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json({ status: "success", data: null });
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(<DialogHarness />);
		await waitForCatalog(queryClient, "INCOME");

		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		expect(await screen.findByText("Selecciona una cuenta.")).toBeVisible();
		expect(screen.getByText("Selecciona una categoría.")).toBeVisible();
		expect(
			screen.getByText(
				"Escribe el monto como un número entero, por ejemplo 1.500.000.",
			),
		).toBeVisible();
		expect(screen.getByText("Escribe una descripción.")).toBeVisible();
		expect(attempts).toBe(0);
	});

	test("un error 400 del backend se pinta en el campo sin cerrar el formulario", async () => {
		let attempts = 0;

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: {
							fields: {
								description: ["La descripción no es válida para el banco."],
							},
						},
					},
					{ status: 400 },
				);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(<DialogHarness />);
		await waitForCatalog(queryClient, "INCOME");

		await fillIncomeForm(user);
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		expect(
			await screen.findByText("La descripción no es válida para el banco."),
		).toBeVisible();
		expect(screen.getByLabelText("Descripción")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		).toBeVisible();
		expect(attempts).toBe(1);
	});

	test("el gasto muestra el selector jerárquico con padres e hijos indentados", async () => {
		mockCommonHandlers();

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="EXPENSE" />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		expect(
			screen.getByText(
				"Un gasto resta del saldo de la cuenta de origen y consume el presupuesto de la categoría elegida.",
			),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: /Categoría/ }));

		const parent = await screen.findByRole("option", { name: "Alimentación" });
		const child = await screen.findByRole("option", { name: /Mercado/ });
		expect(parent).toBeVisible();
		expect(child).toBeVisible();
		expect(child.textContent).not.toEqual(parent.textContent);
	});

	test("una categoría frecuente del gasto selecciona la categoría al pulsarla", async () => {
		const requestUrls: URL[] = [];
		const bodies: unknown[] = [];

		mockCommonHandlers([
			makeTransaction({ id: "recent_1", categoryId: "cat_market" }),
			makeTransaction({ id: "recent_2", categoryId: "cat_market" }),
			makeTransaction({ id: "recent_3", categoryId: "cat_transport" }),
		]);
		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), ({ request }) => {
				requestUrls.push(new URL(request.url));
				return HttpResponse.json({
					status: "success",
					data: {
						items: [
							makeTransaction({ id: "recent_1", categoryId: "cat_market" }),
							makeTransaction({ id: "recent_2", categoryId: "cat_market" }),
							makeTransaction({
								id: "recent_3",
								categoryId: "cat_transport",
							}),
						],
						nextCursor: null,
					},
					message: "Movimientos obtenidos correctamente",
				});
			}),
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), async ({ request }) => {
				bodies.push(await request.json());
				return HttpResponse.json(
					{
						status: "success",
						data: makeTransaction({ type: "EXPENSE" }),
						message: "Movimiento creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="EXPENSE" />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		const suggestion = await screen.findByRole("button", { name: "Mercado" });
		expect(suggestion).toBeVisible();
		expect(screen.getByRole("button", { name: "Transporte" })).toBeVisible();
		expect(requestUrls[0]?.searchParams.get("type")).toBe("EXPENSE");
		expect(requestUrls[0]?.searchParams.get("limit")).toBe("100");

		await user.click(suggestion);
		expect(screen.getByRole("button", { name: /Categoría/ })).toHaveTextContent(
			"Mercado",
		);

		await selectOption(user, /Cuenta/, "Ahorro principal");
		await user.type(screen.getByLabelText("Monto"), "250.000");
		await fillDate(user, "2024-01-16");
		await user.type(screen.getByLabelText("Descripción"), "Compra semanal");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					type: "EXPENSE",
					accountId: "acc_1",
					categoryId: "cat_market",
					amount: 250000,
					occurredAt: "2024-01-16T05:00:00.000Z",
					description: "Compra semanal",
				},
			]),
		);
	});

	test("una transferencia entre la misma cuenta se rechaza en cliente", async () => {
		let attempts = 0;

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), () => {
				attempts += 1;
				return HttpResponse.json({ status: "success", data: null });
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="TRANSFER" />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		expect(
			screen.getByText(
				"Una transferencia genera un asiento débito en el destino y un crédito en el origen: no cambia los totales de ingreso ni de gasto.",
			),
		).toBeVisible();

		await selectOption(user, /Cuenta de origen/, "Ahorro principal");
		await user.click(screen.getByRole("button", { name: /Cuenta destino/ }));
		expect(
			screen.queryByRole("option", { name: "Tarjeta viajera" }),
		).toBeNull();
		expect(screen.queryByRole("option", { name: "Cuenta vieja" })).toBeNull();
		await user.click(
			await screen.findByRole("option", { name: "Ahorro principal" }),
		);

		await user.type(screen.getByLabelText("Monto"), "100.000");
		await fillDate(user, "2024-01-17");
		await user.type(
			screen.getByLabelText("Descripción"),
			"Mismo origen y destino",
		);
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		expect(
			await screen.findByText(
				"La cuenta de origen y la de destino no pueden ser la misma.",
			),
		).toBeVisible();
		expect(attempts).toBe(0);
	});

	test("una transferencia con sobregiro muestra la advertencia y permite guardar", async () => {
		const bodies: unknown[] = [];

		expect(OVERDRAFT_WARNING_ENABLED).toBe(true);

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), async ({ request }) => {
				bodies.push(await request.json());
				return HttpResponse.json(
					{
						status: "success",
						data: makeTransaction({ type: "TRANSFER" }),
						message: "Movimiento creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="TRANSFER" />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		await selectOption(user, /Cuenta de origen/, "Ahorro principal");
		await selectOption(user, /Cuenta destino/, "Cuenta corriente");
		await user.type(screen.getByLabelText("Monto"), "2.000.000");
		await fillDate(user, "2024-01-18");
		await user.type(screen.getByLabelText("Descripción"), "Anticipo");

		expect(
			await screen.findByText(/supera el saldo disponible/i),
		).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					type: "TRANSFER",
					accountId: "acc_1",
					destinationAccountId: "acc_2",
					amount: 2000000,
					occurredAt: "2024-01-18T05:00:00.000Z",
					description: "Anticipo",
				},
			]),
		);
	});

	test("el ajuste muestra saldo actual, previsualiza el impacto y envía a /adjust", async () => {
		const bodies: unknown[] = [];
		const onSaved = vi.fn();

		mockCommonHandlers();
		server.use(
			http.post(
				apiUrl(`${ACCOUNTS_ENDPOINT}/${ACCOUNT_SAVINGS.id}/adjust`),
				async ({ request }) => {
					bodies.push(await request.json());
					return HttpResponse.json({
						status: "success",
						data: makeTransaction({
							type: "ADJUSTMENT",
							description: "Corrección de saldo",
						}),
						message: "Ajuste registrado correctamente",
					});
				},
			),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="ADJUSTMENT" onSaved={onSaved} />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		expect(
			screen.getByText(
				"Un ajuste corrige un descuadre sin tocar ingresos ni gastos. Acepta signo menos (−) para reducciones.",
			),
		).toBeVisible();

		await selectOption(user, /Cuenta/, "Ahorro principal");
		expect(screen.getByText("Saldo actual")).toBeVisible();
		expect(screen.getByText("$1.500.000")).toBeVisible();

		await user.type(screen.getByLabelText("Saldo objetivo"), "2.000.000");
		expect(await screen.findByText("+$500.000")).toBeVisible();

		const targetInput = screen.getByLabelText("Saldo objetivo");
		await user.clear(targetInput);
		await user.type(targetInput, "1.200.000");
		expect(await screen.findByText("−$300.000")).toBeVisible();

		await user.clear(targetInput);
		await user.type(targetInput, "2.000.000");
		await user.type(screen.getByLabelText("Motivo"), "Corrección de saldo");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					targetBalance: 2000000,
					reason: "Corrección de saldo",
				},
			]),
		);
		expect(
			await screen.findByText("Ajuste registrado correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
	});

	test("editar un borrador fija el tipo y hace PATCH en vez de crear", async () => {
		const patches: UpdateDraftPayload[] = [];
		let creates = 0;

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), () => {
				creates += 1;
				return HttpResponse.json({ status: "success", data: null });
			}),
			http.patch(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/${TRANSACTION_FIXTURE.id}`),
				async ({ request }) => {
					const body = (await request.json()) as UpdateDraftPayload;
					patches.push(body);
					return HttpResponse.json({
						status: "success",
						data: {
							...TRANSACTION_FIXTURE,
							...body,
						},
						message: "Borrador actualizado correctamente",
					});
				},
			),
		);

		const onSaved = vi.fn();
		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness draft={TRANSACTION_FIXTURE} onSaved={onSaved} />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		expect(
			screen.getByRole("heading", { name: "Editar borrador" }),
		).toBeVisible();
		expect(screen.getByLabelText("Descripción")).toHaveValue(
			"Compra de mercado",
		);
		expect(screen.getByRole("tab", { name: "Ingreso" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);

		const description = screen.getByLabelText("Descripción");
		await user.clear(description);
		await user.type(description, "Compra editada");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(patches).toEqual([
				{
					accountId: "acc_1",
					amount: 1500000,
					occurredAt: "2024-12-31T05:00:00.000Z",
					description: "Compra editada",
					notes: "sin factura",
					categoryId: "cat_1",
					tags: [],
				},
			]),
		);
		expect(creates).toBe(0);
		expect(
			await screen.findByText("Cambios guardados correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
	});

	test("el envío muestra estado de carga y deshabilita el botón", async () => {
		let release = () => {
			// Se reemplaza al crear la promesa.
		};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let started = false;

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), async () => {
				started = true;
				await gate;
				return HttpResponse.json(
					{
						status: "success",
						data: TRANSACTION_FIXTURE,
						message: "Movimiento creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(<DialogHarness />);
		await waitForCatalog(queryClient, "INCOME");
		await fillIncomeForm(user);

		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() => expect(started).toBe(true));
		expect(
			screen.getByRole("button", { name: /Guardar movimiento/ }),
		).toBeDisabled();

		release();

		expect(
			await screen.findByText("Movimiento creado correctamente"),
		).toBeVisible();
	});

	test("editar un borrador de ajuste envía la fecha editada en el PATCH", async () => {
		const adjustmentDraft = makeTransaction({
			type: "ADJUSTMENT",
			categoryId: null,
			reason: "Corrección de saldo",
		});
		const patches: UpdateDraftPayload[] = [];

		mockCommonHandlers();
		server.use(
			http.patch(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/${TRANSACTION_FIXTURE.id}`),
				async ({ request }) => {
					const body = (await request.json()) as UpdateDraftPayload;
					patches.push(body);
					return HttpResponse.json({
						status: "success",
						data: { ...adjustmentDraft, ...body },
						message: "Borrador actualizado correctamente",
					});
				},
			),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness draft={adjustmentDraft} />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		await fillDate(user, "2024-02-20");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(patches).toEqual([
				{
					accountId: "acc_1",
					amount: 1500000,
					occurredAt: "2024-02-20T05:00:00.000Z",
					description: "Corrección de saldo",
				},
			]),
		);
	});

	test("no se cierra con Escape mientras la mutación sigue pendiente", async () => {
		let release = () => {
			// Se reemplaza al crear la promesa.
		};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let started = false;

		mockCommonHandlers();
		server.use(
			http.post(apiUrl(TRANSACTIONS_ENDPOINT), async () => {
				started = true;
				await gate;
				return HttpResponse.json(
					{
						status: "success",
						data: TRANSACTION_FIXTURE,
						message: "Movimiento creado correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(<DialogHarness />);
		await waitForCatalog(queryClient, "INCOME");
		await fillIncomeForm(user);
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);
		await waitFor(() => expect(started).toBe(true));

		await user.keyboard("{Escape}");

		expect(screen.getByRole("dialog")).toBeVisible();

		release();

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	test("Cancelar cierra el diálogo", async () => {
		mockCommonHandlers();

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(<DialogHarness />);
		await waitForCatalog(queryClient, "INCOME");

		expect(screen.getByRole("dialog")).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	test("KAN-296: un gasto con tarjeta de crédito se envía a /credit-card/purchase", async () => {
		const bodies: unknown[] = [];
		const onSaved = vi.fn();

		mockCommonHandlers();
		server.use(
			http.post(
				apiUrl(
					`${ACCOUNTS_ENDPOINT}/${ACCOUNT_CREDIT_CARD.id}/credit-card/purchase`,
				),
				async ({ request }) => {
					bodies.push(await request.json());
					return HttpResponse.json(
						{
							status: "success",
							data: makeTransaction({
								type: "CREDIT_CARD_PURCHASE",
								accountId: ACCOUNT_CREDIT_CARD.id,
							}),
							message: "Compra con tarjeta registrada correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="EXPENSE" onSaved={onSaved} />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		await selectOption(user, /Cuenta/, "Tarjeta viajera");
		expect(await screen.findByText(/Cupo disponible/)).toBeVisible();
		await selectOption(user, /Categoría/, /Mercado/);
		await user.type(screen.getByLabelText("Monto"), "350.000");
		await fillDate(user, "2024-01-19");
		await user.type(screen.getByLabelText("Descripción"), "Compra con tarjeta");
		await user.type(screen.getByLabelText("Nota"), "Con cuotas");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					categoryId: "cat_market",
					amount: 350000,
					occurredAt: "2024-01-19T05:00:00.000Z",
					description: "Compra con tarjeta",
					notes: "Con cuotas",
				},
			]),
		);
		expect(
			await screen.findByText("Compra con tarjeta registrada correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
	});

	test("KAN-296: un CREDIT_LIMIT_EXCEEDED se pinta en Monto sin cerrar el diálogo", async () => {
		mockCommonHandlers();
		server.use(
			http.post(
				apiUrl(
					`${ACCOUNTS_ENDPOINT}/${ACCOUNT_CREDIT_CARD.id}/credit-card/purchase`,
				),
				() =>
					HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "",
							errors: { code: "CREDIT_LIMIT_EXCEEDED", fields: null },
						},
						{ status: 409 },
					),
			),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="EXPENSE" />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		await selectOption(user, /Cuenta/, "Tarjeta viajera");
		await selectOption(user, /Categoría/, /Mercado/);
		await user.type(screen.getByLabelText("Monto"), "3.000.000");
		await fillDate(user, "2024-01-19");
		await user.type(screen.getByLabelText("Descripción"), "Compra cara");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		expect(
			await screen.findByText(
				"La compra supera el cupo disponible de la tarjeta.",
			),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Nuevo movimiento" }),
		).toBeVisible();
	});

	test("KAN-296: «Pagar tarjeta» envía el pago a /credit-card/payment", async () => {
		const bodies: unknown[] = [];
		const onSaved = vi.fn();

		mockCommonHandlers();
		server.use(
			http.post(
				apiUrl(
					`${ACCOUNTS_ENDPOINT}/${ACCOUNT_CREDIT_CARD.id}/credit-card/payment`,
				),
				async ({ request }) => {
					bodies.push(await request.json());
					return HttpResponse.json(
						{
							status: "success",
							data: makeTransaction({
								type: "CREDIT_CARD_PAYMENT",
								accountId: ACCOUNT_CREDIT_CARD.id,
							}),
							message: "Pago de tarjeta registrado correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DialogHarness defaultType="CARD_PAYMENT" onSaved={onSaved} />,
		);
		await waitForCatalog(queryClient, "EXPENSE");

		expect(screen.getByRole("tab", { name: "Pagar tarjeta" })).toBeVisible();
		expect(
			screen.getByText(
				"Un pago de tarjeta transfiere dinero desde la cuenta de origen hacia la tarjeta: reduce la deuda y el saldo de la cuenta origen.",
			),
		).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: /Tarjeta de crédito/ }),
		);
		expect(
			await screen.findByRole("option", { name: "Tarjeta viajera" }),
		).toBeVisible();
		expect(
			screen.queryByRole("option", { name: "Ahorro principal" }),
		).toBeNull();
		await user.click(screen.getByRole("option", { name: "Tarjeta viajera" }));

		await user.click(screen.getByRole("button", { name: /Cuenta de origen/ }));
		expect(
			await screen.findByRole("option", { name: "Ahorro principal" }),
		).toBeVisible();
		expect(
			screen.queryByRole("option", { name: "Tarjeta viajera" }),
		).toBeNull();
		await user.click(screen.getByRole("option", { name: "Ahorro principal" }));

		await user.type(screen.getByLabelText("Monto"), "200.000");
		await fillDate(user, "2024-01-20");
		await user.type(screen.getByLabelText("Descripción"), "Pago tarjeta");
		await user.click(
			screen.getByRole("button", { name: "Guardar movimiento" }),
		);

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					sourceAccountId: "acc_1",
					amount: 200000,
					occurredAt: "2024-01-20T05:00:00.000Z",
					description: "Pago tarjeta",
				},
			]),
		);
		expect(
			await screen.findByText("Pago de tarjeta registrado correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
	});
});
