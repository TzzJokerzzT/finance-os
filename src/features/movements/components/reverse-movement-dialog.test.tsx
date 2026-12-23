// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { useState } from "react";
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

import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import {
	REVERSE_TRANSACTION_DATA_FIXTURE,
	TRANSACTION_FIXTURE,
} from "../utils/test-fixtures";
import type { ReverseTransactionPayload, Transaction } from "../utils/types";
import { ReverseMovementDialog } from "./reverse-movement-dialog";

function reverseResponse() {
	return HttpResponse.json({
		status: "success",
		data: REVERSE_TRANSACTION_DATA_FIXTURE,
		message: "Movimiento revertido correctamente",
	});
}

function ReverseHarness({
	transaction = TRANSACTION_FIXTURE,
	onReversed,
}: {
	transaction?: Transaction;
	onReversed?: () => void;
}) {
	const [open, setOpen] = useState(true);

	return (
		<ReverseMovementDialog
			transaction={transaction}
			open={open}
			onOpenChange={setOpen}
			onReversed={onReversed}
		/>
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

describe("ReverseMovementDialog", () => {
	test("exige un motivo de 2 a 240 caracteres antes de llamar a la API", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/:id/reverse`), () => {
				attempts += 1;
				return reverseResponse();
			}),
		);
		const user = userEvent.setup();

		renderWithProviders(<ReverseHarness />);

		expect(
			await screen.findByRole("dialog", { name: "Revertir movimiento" }),
		).toBeVisible();
		expect(
			screen.getByText(
				"Se crea el asiento inverso y el original queda marcado como revertido. No se borra nada del libro.",
			),
		).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Revertir movimiento" }),
		);
		expect(
			await screen.findByText("Escribe el motivo de la reversión."),
		).toBeVisible();
		expect(attempts).toBe(0);

		await user.type(screen.getByLabelText("Motivo"), "x");
		await user.click(
			screen.getByRole("button", { name: "Revertir movimiento" }),
		);
		expect(
			await screen.findByText("El motivo debe tener al menos 2 caracteres."),
		).toBeVisible();
		expect(attempts).toBe(0);
	});

	test("Cancelar cierra la confirmación sin llamar a la API", async () => {
		let attempts = 0;
		server.use(
			http.post(apiUrl(`${TRANSACTIONS_ENDPOINT}/:id/reverse`), () => {
				attempts += 1;
				return reverseResponse();
			}),
		);
		const user = userEvent.setup();

		renderWithProviders(<ReverseHarness />);

		expect(
			await screen.findByRole("dialog", { name: "Revertir movimiento" }),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Revertir movimiento" }),
			).toBeNull(),
		);
		expect(attempts).toBe(0);
	});

	test("confirma con el cuerpo exacto, avisa éxito y notifica la reversión", async () => {
		const bodies: unknown[] = [];
		server.use(
			http.post(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/${TRANSACTION_FIXTURE.id}/reverse`),
				async ({ request }) => {
					bodies.push(await request.json());
					return reverseResponse();
				},
			),
		);
		const onReversed = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(<ReverseHarness onReversed={onReversed} />);

		expect(
			await screen.findByRole("dialog", { name: "Revertir movimiento" }),
		).toBeVisible();
		await user.type(screen.getByLabelText("Motivo"), "  Cargo duplicado  ");
		await user.click(
			screen.getByRole("button", { name: "Revertir movimiento" }),
		);

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					reason: "Cargo duplicado",
					idempotencyKey: expect.any(String),
				},
			]),
		);
		expect(
			await screen.findByText("Movimiento revertido correctamente"),
		).toBeVisible();
		expect(onReversed).toHaveBeenCalledTimes(1);
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Revertir movimiento" }),
			).toBeNull(),
		);
	});

	test("reintenta la reversión con la misma clave de idempotencia", async () => {
		const bodies: ReverseTransactionPayload[] = [];
		let attempts = 0;

		server.use(
			http.post(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/${TRANSACTION_FIXTURE.id}/reverse`),
				async ({ request }) => {
					bodies.push((await request.json()) as ReverseTransactionPayload);
					attempts += 1;
					if (attempts === 1) {
						return HttpResponse.json(null, { status: 500 });
					}
					return reverseResponse();
				},
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<ReverseHarness />);

		await screen.findByRole("dialog", { name: "Revertir movimiento" });
		await user.type(screen.getByLabelText("Motivo"), "Cargo duplicado");
		await user.click(
			screen.getByRole("button", { name: "Revertir movimiento" }),
		);

		await waitFor(() => expect(attempts).toBe(1));
		await user.click(
			screen.getByRole("button", { name: "Revertir movimiento" }),
		);

		await waitFor(() => expect(bodies).toHaveLength(2));
		expect(bodies[0].idempotencyKey).toBeTruthy();
		expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
	});

	test("mapea el error del backend al campo Motivo y a un aviso general", async () => {
		let attempts = 0;
		server.use(
			http.post(
				apiUrl(`${TRANSACTIONS_ENDPOINT}/${TRANSACTION_FIXTURE.id}/reverse`),
				() => {
					attempts += 1;
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "No pudimos revertir el movimiento.",
							errors: {
								code: "VALIDATION_ERROR",
								fields: { reason: ["El motivo fue rechazado."] },
							},
						},
						{ status: 400 },
					);
				},
			),
		);
		const onReversed = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(<ReverseHarness onReversed={onReversed} />);

		expect(
			await screen.findByRole("dialog", { name: "Revertir movimiento" }),
		).toBeVisible();
		await user.type(screen.getByLabelText("Motivo"), "Cargo duplicado");
		await user.click(
			screen.getByRole("button", { name: "Revertir movimiento" }),
		);

		expect(await screen.findByText("El motivo fue rechazado.")).toBeVisible();
		expect(screen.getByLabelText("Motivo")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(
			await screen.findByText("No pudimos revertir el movimiento."),
		).toBeVisible();
		expect(onReversed).not.toHaveBeenCalled();
		expect(attempts).toBe(1);
		expect(
			screen.getByRole("dialog", { name: "Revertir movimiento" }),
		).toBeVisible();
	});
});
