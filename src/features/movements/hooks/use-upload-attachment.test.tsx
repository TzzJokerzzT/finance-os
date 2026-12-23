// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { act, waitFor } from "@testing-library/react";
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
	ATTACHMENTS_MESSAGES,
	TRANSACTIONS_ENDPOINT,
} from "../services/attachment-service";
import {
	ATTACHMENT_FIXTURE,
	ATTACHMENT_ID,
	ATTACHMENT_UPLOAD_INTENT_FIXTURE,
	TRANSACTION_ID,
} from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";
import { useUploadAttachment } from "./use-upload-attachment";

const PATH = `${TRANSACTIONS_ENDPOINT}/${TRANSACTION_ID}/attachments`;
const UPLOAD_URL = ATTACHMENT_UPLOAD_INTENT_FIXTURE.uploadUrl;

function pdfFile(): File {
	return new File(
		[new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])],
		"factura.pdf",
		{
			type: "application/pdf",
		},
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
});

afterAll(() => {
	close();
});

describe("useUploadAttachment", () => {
	test("pide intent, sube el archivo, confirma e invalida movimientos", async () => {
		const steps: string[] = [];
		let intentBody: unknown;
		let uploadedContentType: string | null = null;
		server.use(
			http.post(apiUrl(`${PATH}/upload-intent`), async ({ request }) => {
				steps.push("intent");
				intentBody = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: ATTACHMENT_UPLOAD_INTENT_FIXTURE,
						message: "Solicitud creada",
					},
					{ status: 201 },
				);
			}),
			http.put(UPLOAD_URL, ({ request }) => {
				steps.push("put");
				uploadedContentType = request.headers.get("content-type");
				return new HttpResponse(null, { status: 200 });
			}),
			http.post(apiUrl(`${PATH}/${ATTACHMENT_ID}/confirm`), () => {
				steps.push("confirm");
				return HttpResponse.json({
					status: "success",
					data: ATTACHMENT_FIXTURE,
					message: "Adjunto confirmado",
				});
			}),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUploadAttachment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({ transactionId: TRANSACTION_ID, file: pdfFile() });
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(steps).toEqual(["intent", "put", "confirm"]);
		expect(intentBody).toEqual({
			filename: "factura.pdf",
			contentType: "application/pdf",
			sizeBytes: 6,
		});
		expect(uploadedContentType).toBe("application/pdf");
		expect(result.current.data).toEqual(ATTACHMENT_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
	});

	test("normaliza MALICIOUS_FILE_DETECTED del confirm sin invalidar", async () => {
		let confirmCalled = false;
		server.use(
			http.post(apiUrl(`${PATH}/upload-intent`), () =>
				HttpResponse.json(
					{
						status: "success",
						data: ATTACHMENT_UPLOAD_INTENT_FIXTURE,
						message: "",
					},
					{ status: 201 },
				),
			),
			http.put(UPLOAD_URL, () => new HttpResponse(null, { status: 200 })),
			http.post(apiUrl(`${PATH}/${ATTACHMENT_ID}/confirm`), () => {
				confirmCalled = true;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "MALICIOUS_FILE_DETECTED", fields: null },
					},
					{ status: 422 },
				);
			}),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUploadAttachment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({ transactionId: TRANSACTION_ID, file: pdfFile() });
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(confirmCalled).toBe(true);
		expect(result.current.error?.message).toBe(
			"El archivo contiene contenido potencialmente peligroso y no se puede subir.",
		);
		expect(invalidateSpy).not.toHaveBeenCalled();
	});

	test("si el PUT falla devuelve el mensaje de subida y no confirma", async () => {
		let confirmCalled = false;
		server.use(
			http.post(apiUrl(`${PATH}/upload-intent`), () =>
				HttpResponse.json(
					{
						status: "success",
						data: ATTACHMENT_UPLOAD_INTENT_FIXTURE,
						message: "",
					},
					{ status: 201 },
				),
			),
			http.put(UPLOAD_URL, () => new HttpResponse(null, { status: 403 })),
			http.post(apiUrl(`${PATH}/${ATTACHMENT_ID}/confirm`), () => {
				confirmCalled = true;
				return HttpResponse.json({
					status: "success",
					data: ATTACHMENT_FIXTURE,
					message: "",
				});
			}),
		);
		const { result } = renderHookWithQueryClient(() => useUploadAttachment());

		act(() => {
			result.current.mutate({ transactionId: TRANSACTION_ID, file: pdfFile() });
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(confirmCalled).toBe(false);
		expect(result.current.error?.message).toBe(
			ATTACHMENTS_MESSAGES.uploadFailed,
		);
	});
});
