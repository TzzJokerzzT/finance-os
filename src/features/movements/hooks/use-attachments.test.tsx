// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { waitFor } from "@testing-library/react";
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
import { ATTACHMENT_FIXTURE, TRANSACTION_ID } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { useAttachments } from "./use-attachments";

const PATH = `${TRANSACTIONS_ENDPOINT}/${TRANSACTION_ID}/attachments`;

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

describe("useAttachments", () => {
	test("carga la lista de adjuntos del movimiento", async () => {
		server.use(
			http.get(apiUrl(PATH), () =>
				HttpResponse.json({
					status: "success",
					data: [ATTACHMENT_FIXTURE],
					message: "Adjuntos obtenidos correctamente",
				}),
			),
		);
		const { result } = renderHookWithQueryClient(() =>
			useAttachments(TRANSACTION_ID),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual([ATTACHMENT_FIXTURE]);
	});

	test("no consulta cuando el movimiento es nulo", () => {
		const { result } = renderHookWithQueryClient(() => useAttachments(null));

		expect(result.current.fetchStatus).toBe("idle");
	});

	test("normaliza un error del backend en español", async () => {
		server.use(
			http.get(apiUrl(PATH), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "TRANSACTION_NOT_FOUND", fields: null },
					},
					{ status: 404 },
				),
			),
		);
		const { result } = renderHookWithQueryClient(() =>
			useAttachments(TRANSACTION_ID),
		);

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error?.message).toBe(
			"No encontramos el movimiento solicitado.",
		);
	});
});
