// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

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

import {
	ATTACHMENT_DOWNLOAD_FIXTURE,
	ATTACHMENT_FIXTURE,
	ATTACHMENT_ID,
	ATTACHMENT_UPLOAD_INTENT_FIXTURE,
	TRANSACTION_ID,
} from "../utils/test-fixtures";
import {
	ATTACHMENTS_MESSAGES,
	confirmAttachment,
	deleteAttachment,
	getAttachmentDownloadUrl,
	listAttachments,
	requestUploadIntent,
	uploadAttachmentContent,
} from "./attachment-service";

const TRANSACTION_ATTACHMENTS_PATH = `/api/v1/transactions/${TRANSACTION_ID}/attachments`;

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

describe("attachment-service (S1–S4)", () => {
	test("requestUploadIntent envía el cuerpo exacto del contrato", async () => {
		let body: unknown;
		let path = "";
		server.use(
			http.post(
				apiUrl(`${TRANSACTION_ATTACHMENTS_PATH}/upload-intent`),
				async ({ request }) => {
					body = await request.json();
					path = new URL(request.url).pathname;
					return HttpResponse.json(
						{
							status: "success",
							data: ATTACHMENT_UPLOAD_INTENT_FIXTURE,
							message: "Solicitud de subida creada correctamente",
						},
						{ status: 201 },
					);
				},
			),
		);

		const result = await requestUploadIntent(TRANSACTION_ID, {
			filename: "factura.pdf",
			contentType: "application/pdf",
			sizeBytes: 2048,
		});

		expect(path.endsWith(`${TRANSACTION_ATTACHMENTS_PATH}/upload-intent`)).toBe(
			true,
		);
		expect(body).toEqual({
			filename: "factura.pdf",
			contentType: "application/pdf",
			sizeBytes: 2048,
		});
		expect(result).toEqual(ATTACHMENT_UPLOAD_INTENT_FIXTURE);
	});

	test("uploadAttachmentContent hace PUT directo con las cabeceras requeridas", async () => {
		const uploadUrl =
			"https://uploads.financeos.invalid/bucket/att_1?signature=abc";
		let method = "";
		let contentType: string | null = null;
		let sentBytes = -1;
		server.use(
			http.put(uploadUrl, async ({ request }) => {
				method = request.method;
				contentType = request.headers.get("content-type");
				sentBytes = (await request.arrayBuffer()).byteLength;
				return new HttpResponse(null, { status: 200 });
			}),
		);
		const file = new File(
			[new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])],
			"soporte.pdf",
			{
				type: "application/pdf",
			},
		);

		await uploadAttachmentContent(uploadUrl, file, {
			"Content-Type": "application/pdf",
		});

		expect(method).toBe("PUT");
		expect(contentType).toBe("application/pdf");
		expect(sentBytes).toBe(5);
	});

	test("uploadAttachmentContent rechaza URLs que no sean http(s) y respuestas de error", async () => {
		const file = new File([new Uint8Array([0x25])], "soporte.pdf", {
			type: "application/pdf",
		});

		await expect(
			uploadAttachmentContent("javascript:alert(1)", file, {}),
		).rejects.toThrow(ATTACHMENTS_MESSAGES.uploadFailed);

		const uploadUrl =
			"https://uploads.financeos.invalid/bucket/att_1?signature=abc";
		server.use(
			http.put(uploadUrl, () => new HttpResponse(null, { status: 403 })),
		);

		await expect(uploadAttachmentContent(uploadUrl, file, {})).rejects.toThrow(
			ATTACHMENTS_MESSAGES.uploadFailed,
		);
	});

	test("confirmAttachment confirma el adjunto y devuelve su vista", async () => {
		let confirmPath = "";
		server.use(
			http.post(
				apiUrl(`${TRANSACTION_ATTACHMENTS_PATH}/${ATTACHMENT_ID}/confirm`),
				({ request }) => {
					confirmPath = new URL(request.url).pathname;
					return HttpResponse.json({
						status: "success",
						data: ATTACHMENT_FIXTURE,
						message: "Adjunto confirmado correctamente",
					});
				},
			),
		);

		const result = await confirmAttachment(TRANSACTION_ID, ATTACHMENT_ID);

		expect(
			confirmPath.endsWith(
				`${TRANSACTION_ATTACHMENTS_PATH}/${ATTACHMENT_ID}/confirm`,
			),
		).toBe(true);
		expect(result).toEqual(ATTACHMENT_FIXTURE);
	});

	test("listAttachments devuelve la lista de adjuntos", async () => {
		server.use(
			http.get(apiUrl(TRANSACTION_ATTACHMENTS_PATH), () =>
				HttpResponse.json({
					status: "success",
					data: [ATTACHMENT_FIXTURE],
					message: "Adjuntos obtenidos correctamente",
				}),
			),
		);

		await expect(listAttachments(TRANSACTION_ID)).resolves.toEqual([
			ATTACHMENT_FIXTURE,
		]);
	});

	test("getAttachmentDownloadUrl devuelve la URL prefirmada", async () => {
		server.use(
			http.get(
				apiUrl(`${TRANSACTION_ATTACHMENTS_PATH}/${ATTACHMENT_ID}/download`),
				() =>
					HttpResponse.json({
						status: "success",
						data: ATTACHMENT_DOWNLOAD_FIXTURE,
						message: "Descarga autorizada correctamente",
					}),
			),
		);

		await expect(
			getAttachmentDownloadUrl(TRANSACTION_ID, ATTACHMENT_ID),
		).resolves.toEqual(ATTACHMENT_DOWNLOAD_FIXTURE);
	});

	test("deleteAttachment hace DELETE del adjunto", async () => {
		let called = false;
		server.use(
			http.delete(
				apiUrl(`${TRANSACTION_ATTACHMENTS_PATH}/${ATTACHMENT_ID}`),
				() => {
					called = true;
					return new HttpResponse(null, { status: 204 });
				},
			),
		);

		await deleteAttachment(TRANSACTION_ID, ATTACHMENT_ID);

		expect(called).toBe(true);
	});
});
