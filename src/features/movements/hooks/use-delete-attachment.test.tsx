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
import { ATTACHMENT_ID, TRANSACTION_ID } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useDeleteAttachment } from "./use-delete-attachment";
import { TRANSACTIONS_QUERY_KEY } from "./use-transactions";

const PATH = `${TRANSACTIONS_ENDPOINT}/${TRANSACTION_ID}/attachments/${ATTACHMENT_ID}`;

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

describe("useDeleteAttachment", () => {
	test("elimina el adjunto e invalida movimientos", async () => {
		let called = false;
		server.use(
			http.delete(apiUrl(PATH), () => {
				called = true;
				return new HttpResponse(null, { status: 204 });
			}),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useDeleteAttachment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({
				transactionId: TRANSACTION_ID,
				attachmentId: ATTACHMENT_ID,
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(called).toBe(true);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: TRANSACTIONS_QUERY_KEY,
		});
	});

	test("normaliza ATTACHMENT_TRANSACTION_REVERSED sin invalidar", async () => {
		server.use(
			http.delete(apiUrl(PATH), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "ATTACHMENT_TRANSACTION_REVERSED", fields: null },
					},
					{ status: 409 },
				),
			),
		);
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useDeleteAttachment(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({
				transactionId: TRANSACTION_ID,
				attachmentId: ATTACHMENT_ID,
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error?.message).toBe(
			"El movimiento está revertido y sus adjuntos son de solo lectura.",
		);
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
