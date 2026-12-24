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

import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import {
	ATTACHMENT_DOWNLOAD_FIXTURE,
	ATTACHMENT_FIXTURE,
	ATTACHMENT_ID,
	ATTACHMENT_UPLOAD_INTENT_FIXTURE,
	TRANSACTION_FIXTURE,
	TRANSACTION_ID,
} from "../utils/test-fixtures";
import type { Transaction } from "../utils/types";
import { MovementAttachmentsSection } from "./movement-attachments-section";

const LIST_PATH = `${TRANSACTIONS_ENDPOINT}/${TRANSACTION_ID}/attachments`;
const UPLOAD_URL = ATTACHMENT_UPLOAD_INTENT_FIXTURE.uploadUrl;

function baseTransaction(overrides: Partial<Transaction> = {}): Transaction {
	return {
		...TRANSACTION_FIXTURE,
		id: TRANSACTION_ID,
		type: "EXPENSE",
		reversedAt: null,
		...overrides,
	};
}

function pdfFile(): File {
	return new File(
		[Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])],
		"factura.pdf",
		{ type: "application/pdf" },
	);
}

function listResponse(items = [ATTACHMENT_FIXTURE]) {
	return HttpResponse.json({
		status: "success",
		data: items,
		message: "Adjuntos obtenidos correctamente",
	});
}

function uploadHandlers(steps: string[], confirmResponse?: Response) {
	return [
		http.post(apiUrl(`${LIST_PATH}/upload-intent`), () => {
			steps.push("intent");
			return HttpResponse.json(
				{
					status: "success",
					data: ATTACHMENT_UPLOAD_INTENT_FIXTURE,
					message: "",
				},
				{ status: 201 },
			);
		}),
		http.put(UPLOAD_URL, () => {
			steps.push("put");
			return new HttpResponse(null, { status: 200 });
		}),
		http.post(apiUrl(`${LIST_PATH}/${ATTACHMENT_ID}/confirm`), () => {
			steps.push("confirm");
			return (
				confirmResponse ??
				HttpResponse.json({
					status: "success",
					data: ATTACHMENT_FIXTURE,
					message: "",
				})
			);
		}),
	];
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
	vi.restoreAllMocks();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("MovementAttachmentsSection (S2–S7)", () => {
	test("muestra los adjuntos con metadatos, tipo legible y contador", async () => {
		server.use(http.get(apiUrl(LIST_PATH), () => listResponse()));

		renderWithProviders(
			<MovementAttachmentsSection transaction={baseTransaction()} />,
		);

		expect(await screen.findByText("Adjuntos (1 / 5)")).toBeVisible();
		expect(screen.getByText("factura.pdf")).toBeVisible();
		expect(screen.getByText(/2,0 KB · PDF/)).toBeVisible();
		expect(screen.getByText("Ana Pérez")).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Descargar factura.pdf" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Eliminar factura.pdf" }),
		).toBeVisible();
	});

	test("rechaza en cliente un tipo no permitido sin pedir upload-intent", async () => {
		const requests: string[] = [];
		server.use(
			http.get(apiUrl(LIST_PATH), () => listResponse([])),
			http.post(apiUrl(`${LIST_PATH}/upload-intent`), () => {
				requests.push("intent");
				return HttpResponse.json({ status: "error", data: null, message: "" });
			}),
		);
		const user = userEvent.setup({ applyAccept: false });
		renderWithProviders(
			<MovementAttachmentsSection transaction={baseTransaction()} />,
		);
		await screen.findByText("Sin archivos adjuntos.");

		const input = screen.getByLabelText("Adjuntar archivo");
		const malicious = new File(["<svg></svg>"], "dibujo.svg", {
			type: "image/svg+xml",
		});
		await user.upload(input, malicious);

		expect(
			await screen.findByText("El tipo de archivo no está permitido."),
		).toBeVisible();
		expect(requests).toEqual([]);
	});

	test("sube un PDF válido con intent, PUT prefirmado y confirm", async () => {
		const steps: string[] = [];
		let intentBody: unknown;
		server.use(
			http.get(apiUrl(LIST_PATH), () => listResponse([])),
			http.post(apiUrl(`${LIST_PATH}/upload-intent`), async ({ request }) => {
				steps.push("intent");
				intentBody = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: ATTACHMENT_UPLOAD_INTENT_FIXTURE,
						message: "",
					},
					{ status: 201 },
				);
			}),
			http.put(UPLOAD_URL, () => {
				steps.push("put");
				return new HttpResponse(null, { status: 200 });
			}),
			http.post(apiUrl(`${LIST_PATH}/${ATTACHMENT_ID}/confirm`), () => {
				steps.push("confirm");
				return HttpResponse.json({
					status: "success",
					data: ATTACHMENT_FIXTURE,
					message: "",
				});
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<MovementAttachmentsSection transaction={baseTransaction()} />,
		);
		await screen.findByText("Sin archivos adjuntos.");

		await user.upload(screen.getByLabelText("Adjuntar archivo"), pdfFile());

		await waitFor(() => expect(steps).toEqual(["intent", "put", "confirm"]));
		expect(intentBody).toEqual({
			filename: "factura.pdf",
			contentType: "application/pdf",
			sizeBytes: 8,
		});
		expect(
			await screen.findByText("Adjunto agregado correctamente"),
		).toBeVisible();
	});

	test("muestra el error del backend cuando el confirm rechaza el archivo", async () => {
		const steps: string[] = [];
		server.use(
			http.get(apiUrl(LIST_PATH), () => listResponse([])),
			...uploadHandlers(
				steps,
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "MALICIOUS_FILE_DETECTED", fields: null },
					},
					{ status: 422 },
				),
			),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<MovementAttachmentsSection transaction={baseTransaction()} />,
		);
		await screen.findByText("Sin archivos adjuntos.");

		await user.upload(screen.getByLabelText("Adjuntar archivo"), pdfFile());

		expect(
			await screen.findByText(
				"El archivo contiene contenido potencialmente peligroso y no se puede subir.",
			),
		).toBeVisible();
	});

	test("elimina un adjunto solo tras confirmar la acción", async () => {
		let deleted = false;
		server.use(
			http.get(apiUrl(LIST_PATH), () => listResponse()),
			http.delete(apiUrl(`${LIST_PATH}/${ATTACHMENT_ID}`), () => {
				deleted = true;
				return new HttpResponse(null, { status: 204 });
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<MovementAttachmentsSection transaction={baseTransaction()} />,
		);

		await user.click(
			await screen.findByRole("button", { name: "Eliminar factura.pdf" }),
		);
		expect(deleted).toBe(false);

		await user.click(
			screen.getByRole("button", { name: "Confirmar eliminación" }),
		);

		await waitFor(() => expect(deleted).toBe(true));
		expect(
			await screen.findByText("Adjunto eliminado correctamente"),
		).toBeVisible();
	});

	test("descarga abriendo la URL prefirmada en una pestaña nueva", async () => {
		const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
		server.use(
			http.get(apiUrl(LIST_PATH), () => listResponse()),
			http.get(apiUrl(`${LIST_PATH}/${ATTACHMENT_ID}/download`), () =>
				HttpResponse.json({
					status: "success",
					data: ATTACHMENT_DOWNLOAD_FIXTURE,
					message: "",
				}),
			),
		);
		const user = userEvent.setup();
		renderWithProviders(
			<MovementAttachmentsSection transaction={baseTransaction()} />,
		);

		await user.click(
			await screen.findByRole("button", { name: "Descargar factura.pdf" }),
		);

		await waitFor(() =>
			expect(openSpy).toHaveBeenCalledWith(
				ATTACHMENT_DOWNLOAD_FIXTURE.downloadUrl,
				"_blank",
				"noopener,noreferrer",
			),
		);
	});

	test("muestra el movimiento revertido como solo lectura", async () => {
		server.use(http.get(apiUrl(LIST_PATH), () => listResponse()));
		renderWithProviders(
			<MovementAttachmentsSection
				transaction={baseTransaction({
					reversedAt: "2025-01-11T10:00:00.000Z",
				})}
			/>,
		);

		await screen.findByText("Adjuntos (1 / 5)");
		expect(
			screen.getByText(
				"El movimiento está revertido: sus adjuntos son de solo lectura.",
			),
		).toBeVisible();
		expect(
			screen.queryByRole("button", { name: "Adjuntar archivo" }),
		).toBeNull();
		expect(
			screen.queryByRole("button", { name: "Eliminar factura.pdf" }),
		).toBeNull();
	});

	test("avisa cuando el tipo de movimiento no admite adjuntos", async () => {
		server.use(http.get(apiUrl(LIST_PATH), () => listResponse([])));
		renderWithProviders(
			<MovementAttachmentsSection
				transaction={baseTransaction({ type: "GOAL_ALLOCATION" })}
			/>,
		);

		expect(
			await screen.findByText("Este movimiento no admite adjuntos."),
		).toBeVisible();
		expect(
			screen.queryByRole("button", { name: "Adjuntar archivo" }),
		).toBeNull();
	});
});
