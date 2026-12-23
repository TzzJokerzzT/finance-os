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

import { CATEGORIES_ENDPOINT } from "../services/category-service";
import { CATEGORY_LIST_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import {
	CATEGORIES_QUERY_KEY,
	categoriesListQueryKey,
	useCategories,
} from "./use-categories";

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

describe("query keys de categorías", () => {
	test("deriva el listado del prefijo propio", () => {
		expect(CATEGORIES_QUERY_KEY).toEqual(["categories"]);
		expect(categoriesListQueryKey({ type: "EXPENSE" })).toEqual([
			"categories",
			"list",
			{ type: "EXPENSE" },
		]);
	});
});

describe("useCategories", () => {
	test("carga el listado y el árbol con sus parámetros", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return HttpResponse.json({
					status: "success",
					data: CATEGORY_LIST_FIXTURE,
					message: "Categorías obtenidas correctamente",
				});
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useCategories({ type: "EXPENSE", includeInactive: true }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(CATEGORY_LIST_FIXTURE);
		expect(requestedUrl?.searchParams.get("type")).toBe("EXPENSE");
		expect(requestedUrl?.searchParams.get("includeInactive")).toBe("true");
	});

	test("normaliza el error 401 a un mensaje en español", async () => {
		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() => useCategories());

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Tu sesión expiró. Inicia sesión de nuevo.",
		});
	});
});
