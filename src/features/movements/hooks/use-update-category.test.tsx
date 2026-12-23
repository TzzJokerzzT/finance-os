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
import { useUpdateCategory } from "./use-update-category";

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

describe("useUpdateCategory", () => {
	test("actualiza la categoría e invalida la caché de categorías", async () => {
		const updated = { ...CATEGORY_FIXTURE, name: "Mercado", isActive: false };
		let body: unknown;
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateCategory(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(
				apiUrl(`${CATEGORIES_ENDPOINT}/cat_1`),
				async ({ request }) => {
					body = await request.json();
					return HttpResponse.json({
						status: "success",
						data: updated,
						message: "Categoría actualizada correctamente",
					});
				},
			),
		);

		act(() => {
			result.current.mutate({
				id: "cat_1",
				payload: { name: "Mercado", parentId: null, isActive: false },
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(body).toEqual({
			name: "Mercado",
			parentId: null,
			isActive: false,
		});
		expect(result.current.data).toEqual(updated);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: CATEGORIES_QUERY_KEY,
		});
	});

	test("normaliza CATEGORY_CYCLE_DETECTED al campo padre sin invalidar", async () => {
		const { result, queryClient } = renderHookWithQueryClient(() =>
			useUpdateCategory(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		server.use(
			http.patch(apiUrl(`${CATEGORIES_ENDPOINT}/cat_1`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "CATEGORY_CYCLE_DETECTED", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		act(() => {
			result.current.mutate({
				id: "cat_1",
				payload: { parentId: "cat_1" },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {
				parentId: "No puedes mover una categoría dentro de su propia rama.",
			},
			message: undefined,
		});
		expect(invalidateSpy).not.toHaveBeenCalled();
	});
});
