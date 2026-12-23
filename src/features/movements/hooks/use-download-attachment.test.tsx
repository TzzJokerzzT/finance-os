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

import { TRANSACTIONS_ENDPOINT } from "../services/transaction-service";
import {
	ATTACHMENT_DOWNLOAD_FIXTURE,
	ATTACHMENT_ID,
	TRANSACTION_ID,
} from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useDownloadAttachment } from "./use-download-attachment";

const PATH = `${TRANSACTIONS_ENDPOINT}/${TRANSACTION_ID}/attachments/${ATTACHMENT_ID}/download`;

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

describe("useDownloadAttachment", () => {
	test("obtiene la URL prefirmada de descarga", async () => {
		server.use(
			http.get(apiUrl(PATH), () =>
				HttpResponse.json({
					status: "success",
					data: ATTACHMENT_DOWNLOAD_FIXTURE,
					message: "Descarga autorizada",
				}),
			),
		);
		const { result } = renderHookWithQueryClient(() => useDownloadAttachment());

		act(() => {
			result.current.mutate({
				transactionId: TRANSACTION_ID,
				attachmentId: ATTACHMENT_ID,
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data).toEqual(ATTACHMENT_DOWNLOAD_FIXTURE);
	});

	test("normaliza ATTACHMENT_NOT_FOUND", async () => {
		server.use(
			http.get(apiUrl(PATH), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "ATTACHMENT_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);
		const { result } = renderHookWithQueryClient(() => useDownloadAttachment());

		act(() => {
			result.current.mutate({
				transactionId: TRANSACTION_ID,
				attachmentId: ATTACHMENT_ID,
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error?.message).toBe(
			"No encontramos el adjunto solicitado.",
		);
	});
});
