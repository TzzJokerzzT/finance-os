// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen } from "@testing-library/react";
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

import { CATEGORIES_ENDPOINT } from "../services/category-service";
import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import { CATEGORY_FIXTURE, TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import type { Transaction } from "../utils/types";
import { MovementDetailDialog } from "./movement-detail-dialog";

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

const DESTINATION_ACCOUNT: Account = {
	...ACCOUNT,
	id: "acc_2",
	ledgerAccountId: "led_2",
	name: "Fondo viaje",
};

function success<T>(data: T, message = "Ok") {
	return HttpResponse.json({
		status: "success",
		data,
		message,
	});
}

function transactionResponse(transaction: Transaction) {
	return success(transaction, "Movimiento obtenido correctamente");
}

function accountsResponse(items: Account[]) {
	return success(
		{
			items,
			pagination: { total: items.length, limit: 100, offset: 0 },
		},
		"Cuentas obtenidas correctamente",
	);
}

function categoriesResponse() {
	return success(
		{
			items: [CATEGORY_FIXTURE],
			tree: [{ ...CATEGORY_FIXTURE, children: [] }],
		},
		"Categorías obtenidas correctamente",
	);
}

function setupDetailHandlers(
	transactions: Map<string, Transaction>,
	accounts: Account[],
) {
	server.use(
		http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/:id`), ({ params }) => {
			const transaction = transactions.get(String(params.id));

			if (!transaction) {
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "No encontramos el movimiento solicitado.",
					},
					{ status: 404 },
				);
			}

			return transactionResponse(transaction);
		}),
		http.get(apiUrl(ACCOUNTS_ENDPOINT), () => accountsResponse(accounts)),
		http.get(apiUrl(CATEGORIES_ENDPOINT), () => categoriesResponse()),
		http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/:id/attachments`), () =>
			success([], "Adjuntos obtenidos correctamente"),
		),
	);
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

describe("MovementDetailDialog", () => {
	test("muestra el detalle con cuenta y categoría resueltas en cliente", async () => {
		setupDetailHandlers(
			new Map([[TRANSACTION_FIXTURE.id, TRANSACTION_FIXTURE]]),
			[ACCOUNT],
		);

		renderWithProviders(
			<MovementDetailDialog
				transactionId={TRANSACTION_FIXTURE.id}
				open
				onOpenChange={() => {}}
			/>,
		);

		expect(
			await screen.findByRole("dialog", { name: "Detalle del movimiento" }),
		).toBeVisible();
		expect(await screen.findByText("Ahorro principal")).toBeVisible();
		expect(screen.getByText("Alimentación")).toBeVisible();
		expect(screen.getByText("Compra de mercado")).toBeVisible();
		expect(screen.getByText("Gasto")).toBeVisible();
		expect(screen.getByText("Registrado")).toBeVisible();
		expect(screen.getByText("$1.500.000")).toBeVisible();
		expect(screen.getByText("31 dic 2024")).toBeVisible();
		expect(screen.getByText("sin factura")).toBeVisible();
	});

	test("resuelve también la cuenta destino de una transferencia", async () => {
		const transfer: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_transfer",
			type: "TRANSFER",
			categoryId: null,
			destinationAccountId: DESTINATION_ACCOUNT.id,
			description: "Traslado a ahorro",
		};
		setupDetailHandlers(new Map([[transfer.id, transfer]]), [
			ACCOUNT,
			DESTINATION_ACCOUNT,
		]);

		renderWithProviders(
			<MovementDetailDialog
				transactionId={transfer.id}
				open
				onOpenChange={() => {}}
			/>,
		);

		expect(await screen.findByText("Ahorro principal")).toBeVisible();
		expect(screen.getByText("Fondo viaje")).toBeVisible();
		expect(screen.getByText("Cuenta destino")).toBeVisible();
		expect(screen.getByText("Transferencia")).toBeVisible();
	});

	test("un movimiento revertido muestra la marca Revertida", async () => {
		const reversed: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_reversed",
			reversedAt: "2025-01-01T10:00:00.000Z",
		};
		setupDetailHandlers(new Map([[reversed.id, reversed]]), [ACCOUNT]);

		renderWithProviders(
			<MovementDetailDialog
				transactionId={reversed.id}
				open
				onOpenChange={() => {}}
			/>,
		);

		expect(await screen.findByText("Revertida")).toBeVisible();
	});

	test("una reversión se marca aunque su tipo no sea REVERSAL", async () => {
		const reversal: Transaction = {
			...TRANSACTION_FIXTURE,
			id: "txn_reversal",
			reversalOfId: TRANSACTION_FIXTURE.id,
		};
		setupDetailHandlers(new Map([[reversal.id, reversal]]), [ACCOUNT]);

		renderWithProviders(
			<MovementDetailDialog
				transactionId={reversal.id}
				open
				onOpenChange={() => {}}
			/>,
		);

		expect(await screen.findByText("Reversión")).toBeVisible();
	});

	test("oculta Revertir en borradores, reversiones y movimientos revertidos", async () => {
		const cases: Transaction[] = [
			{ ...TRANSACTION_FIXTURE, id: "txn_draft", status: "DRAFT" },
			{
				...TRANSACTION_FIXTURE,
				id: "txn_reversal",
				type: "REVERSAL",
				reversalOfId: TRANSACTION_FIXTURE.id,
			},
			{
				...TRANSACTION_FIXTURE,
				id: "txn_reversed",
				reversedAt: "2025-01-01T10:00:00.000Z",
			},
		];

		for (const transaction of cases) {
			setupDetailHandlers(new Map([[transaction.id, transaction]]), [ACCOUNT]);

			const { unmount } = renderWithProviders(
				<MovementDetailDialog
					transactionId={transaction.id}
					open
					onOpenChange={() => {}}
				/>,
			);

			expect(await screen.findByText(transaction.description)).toBeVisible();
			expect(screen.queryByRole("button", { name: "Revertir" })).toBeNull();
			unmount();
		}
	});

	test("expone Revertir para un POSTED y abre la confirmación con el copy de S9", async () => {
		setupDetailHandlers(
			new Map([[TRANSACTION_FIXTURE.id, TRANSACTION_FIXTURE]]),
			[ACCOUNT],
		);
		const user = userEvent.setup();

		renderWithProviders(
			<MovementDetailDialog
				transactionId={TRANSACTION_FIXTURE.id}
				open
				onOpenChange={() => {}}
			/>,
		);

		await user.click(await screen.findByRole("button", { name: "Revertir" }));

		expect(
			await screen.findByRole("dialog", { name: "Revertir movimiento" }),
		).toBeVisible();
		expect(
			screen.getByText(
				"Se crea el asiento inverso y el original queda marcado como revertido. No se borra nada del libro.",
			),
		).toBeVisible();
		expect(screen.getByRole("button", { name: "Cancelar" })).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Revertir movimiento" }),
		).toBeVisible();
	});

	test("muestra el error del detalle y reintenta con refetch", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(`${TRANSACTIONS_ENDPOINT}/:id`), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "No pudimos cargar el movimiento.",
						},
						{ status: 500 },
					);
				}

				return transactionResponse(TRANSACTION_FIXTURE);
			}),
			http.get(apiUrl(ACCOUNTS_ENDPOINT), () => accountsResponse([ACCOUNT])),
			http.get(apiUrl(CATEGORIES_ENDPOINT), () => categoriesResponse()),
		);
		const user = userEvent.setup();

		renderWithProviders(
			<MovementDetailDialog
				transactionId={TRANSACTION_FIXTURE.id}
				open
				onOpenChange={() => {}}
			/>,
		);

		expect(
			await screen.findByText("No pudimos cargar el movimiento."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(
			await screen.findByText(TRANSACTION_FIXTURE.description),
		).toBeVisible();
		expect(attempts).toBe(2);
	});
});
