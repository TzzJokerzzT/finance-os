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

import { CATEGORIES_ENDPOINT } from "../services/category-service";
import { CATEGORY_FIXTURE } from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import { CATEGORIES_QUERY_KEY } from "./use-categories";
import { useCreateCategory } from "./use-create-category";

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

describe("useCreateCategory", () => {
	test("crea la categoría e invalida la caché de categorías", async () => {
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateCategory(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(CATEGORIES_ENDPOINT), async ({ request }) => {
				body = await request.json();
				return HttpResponse.json(
					{
						status: "success",
						data: CATEGORY_FIXTURE,
						message: "Categoría creada correctamente",
					},
					{ status: 201 },
				);
			}),
		);

		act(() => {
			result.current.mutate({
				name: "Alimentación",
				type: "EXPENSE",
				parentId: "cat_parent",
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({
			name: "Alimentación",
			type: "EXPENSE",
			parentId: "cat_parent",
		});
		expect(result.current.data).toEqual(CATEGORY_FIXTURE);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: CATEGORIES_QUERY_KEY,
		});
	});

	test("normaliza CATEGORY_NAME_TAKEN al campo nombre sin invalidar", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useCreateCategory(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.post(apiUrl(CATEGORIES_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "CATEGORY_NAME_TAKEN", fields: null },
					},
					{ status: 409 },
				),
			),
		);

		act(() => {
			result.current.mutate({ name: "Alimentación", type: "EXPENSE" });
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: { name: "Ya existe una categoría con ese nombre." },
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
