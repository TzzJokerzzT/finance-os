// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor, within } from "@testing-library/react";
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

import { TRANSACTIONS_QUERY_KEY } from "../hooks/use-transactions";
import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import { TRANSACTION_FIXTURE } from "../utils/test-fixtures";
import type { Transaction } from "../utils/types";
import { DraftsPanel } from "./drafts-panel";

const DRAFT: Transaction = {
	...TRANSACTION_FIXTURE,
	status: "DRAFT",
};

function listResponse(items: Transaction[]) {
	return HttpResponse.json({
		status: "success",
		data: { items, nextCursor: null },
		message: "Movimientos obtenidos correctamente",
	});
}

function publishedResponse(transaction: Transaction) {
	return HttpResponse.json({
		status: "success",
		data: { ...transaction, status: "POSTED" },
		message: "Movimiento publicado correctamente",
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

describe("DraftsPanel", () => {
	test("lista los borradores con tipo, descripción, monto y fecha", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return listResponse([DRAFT]);
			}),
		);

		renderWithProviders(<DraftsPanel onEdit={vi.fn()} />);

		expect(screen.getByText("Cargando borradores…")).toBeVisible();
		expect(await screen.findByText(DRAFT.description)).toBeVisible();
		expect(screen.getByText("Gasto")).toBeVisible();
		expect(screen.getByText("$1.500.000")).toBeVisible();
		expect(screen.getByText("31 dic 2024")).toBeVisible();
		expect(requestedUrl?.searchParams.get("status")).toBe("DRAFT");
		expect(requestedUrl?.searchParams.get("limit")).toBe("100");
	});

	test("Editar entrega el borrador seleccionado a onEdit", async () => {
		const onEdit = vi.fn();

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), () => listResponse([DRAFT])),
		);

		const user = userEvent.setup();
		renderWithProviders(<DraftsPanel onEdit={onEdit} />);

		await screen.findByText(DRAFT.description);
		await user.click(screen.getByRole("button", { name: "Editar" }));

		expect(onEdit).toHaveBeenCalledWith(DRAFT);
	});

	test("pide confirmación explícita y no publica antes de confirmar", async () => {
		let publishCalls = 0;

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), () => listResponse([DRAFT])),
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/${DRAFT.id}/publish`), () => {
				publishCalls += 1;
				return publishedResponse(DRAFT);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<DraftsPanel onEdit={vi.fn()} />);

		await screen.findByText(DRAFT.description);
		await user.click(screen.getByRole("button", { name: "Publicar" }));

		const dialog = await screen.findByRole("alertdialog");
		expect(dialog).toBeVisible();
		expect(
			within(dialog).getByRole("button", { name: "Cancelar" }),
		).toBeVisible();
		expect(
			within(dialog).getByRole("button", { name: "Publicar" }),
		).toBeVisible();
		expect(publishCalls).toBe(0);

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
		expect(publishCalls).toBe(0);
		expect(screen.getByText(DRAFT.description)).toBeVisible();
	});

	test("al confirmar publica, muestra éxito, avisa y refresca el listado", async () => {
		let items: Transaction[] = [DRAFT];
		let publishCalls = 0;
		let listCalls = 0;
		const onChanged = vi.fn();

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), () => {
				listCalls += 1;
				return listResponse(items);
			}),
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/${DRAFT.id}/publish`), () => {
				publishCalls += 1;
				items = [];
				return publishedResponse(DRAFT);
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DraftsPanel onEdit={vi.fn()} onChanged={onChanged} />,
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		await screen.findByText(DRAFT.description);
		expect(listCalls).toBe(1);

		await user.click(screen.getByRole("button", { name: "Publicar" }));
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Publicar" }));

		await waitFor(() => expect(publishCalls).toBe(1));
		expect(
			await screen.findByText("Movimiento publicado correctamente"),
		).toBeVisible();
		await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
		await waitFor(() => expect(listCalls).toBe(2));
		await waitFor(() =>
			expect(screen.queryByText(DRAFT.description)).toBeNull(),
		);
	});

	test("un error de la API muestra su mensaje y mantiene el borrador listado", async () => {
		let publishCalls = 0;

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), () => listResponse([DRAFT])),
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/${DRAFT.id}/publish`), () => {
				publishCalls += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "INVALID_TRANSACTION_TRANSITION", fields: null },
					},
					{ status: 409 },
				);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<DraftsPanel onEdit={vi.fn()} />);

		await screen.findByText(DRAFT.description);
		await user.click(screen.getByRole("button", { name: "Publicar" }));
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Publicar" }));

		expect(
			await screen.findByText(
				"El movimiento no admite esa operación en su estado actual.",
			),
		).toBeVisible();
		expect(publishCalls).toBe(1);
		expect(screen.getByText(DRAFT.description)).toBeVisible();
	});

	test("muestra el estado vacío cuando no hay borradores", async () => {
		server.use(http.get(apiUrl(TRANSACTIONS_ENDPOINT), () => listResponse([])));

		renderWithProviders(<DraftsPanel onEdit={vi.fn()} />);

		expect(await screen.findByText("No hay borradores")).toBeVisible();
		expect(screen.queryByRole("button", { name: "Publicar" })).toBeNull();
	});

	test("muestra el error del listado y reintenta con refetch", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(TRANSACTIONS_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "No pudimos cargar los borradores.",
						},
						{ status: 500 },
					);
				}

				return listResponse([DRAFT]);
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<DraftsPanel onEdit={vi.fn()} />);

		expect(
			await screen.findByText("No pudimos cargar los borradores."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText(DRAFT.description)).toBeVisible();
		expect(attempts).toBe(2);
	});
});
