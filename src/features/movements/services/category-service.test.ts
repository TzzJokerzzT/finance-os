// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { isAxiosError } from "axios";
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
	CATEGORY_FIXTURE,
	CATEGORY_LIST_FIXTURE,
} from "../utils/test-fixtures";
import type {
	CreateCategoryPayload,
	UpdateCategoryPayload,
} from "../utils/types";
import {
	CATEGORIES_ENDPOINT,
	createCategory,
	listCategories,
	updateCategory,
} from "./category-service";

function success<T>(data: T, message = "Operación exitosa") {
	return HttpResponse.json({ status: "success", data, message });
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

describe("listCategories", () => {
	test(`hace GET ${CATEGORIES_ENDPOINT} con tipo e inactivas y devuelve data.data`, async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(CATEGORY_LIST_FIXTURE);
			}),
		);

		const result = await listCategories({
			type: "EXPENSE",
			includeInactive: true,
		});

		expect(requestedUrl?.pathname).toBe(CATEGORIES_ENDPOINT);
		expect(requestedUrl?.searchParams.get("type")).toBe("EXPENSE");
		expect(requestedUrl?.searchParams.get("includeInactive")).toBe("true");
		expect(result).toEqual(CATEGORY_LIST_FIXTURE);
	});

	test("sin parámetros no agrega filtros a la consulta", async () => {
		let requestedUrl: URL | undefined;

		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success({ items: [], tree: [] });
			}),
		);

		const result = await listCategories();

		expect(requestedUrl?.search).toBe("");
		expect(result).toEqual({ items: [], tree: [] });
	});

	test("deja pasar el error de axios de un 401", async () => {
		server.use(
			http.get(apiUrl(CATEGORIES_ENDPOINT), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "No autorizado" },
					{ status: 401 },
				),
			),
		);

		const error = await listCategories().catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(401);
	});
});

describe("createCategory", () => {
	test(`hace POST ${CATEGORIES_ENDPOINT} con el cuerpo y devuelve la categoría (201)`, async () => {
		const payload: CreateCategoryPayload = {
			name: "Alimentación",
			type: "EXPENSE",
			parentId: "cat_parent",
		};
		let body: unknown;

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

		const result = await createCategory(payload);

		expect(body).toEqual(payload);
		expect(result).toEqual(CATEGORY_FIXTURE);
	});

	test("deja pasar el 409 CATEGORY_NAME_TAKEN", async () => {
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

		const error = await createCategory({
			name: "Alimentación",
			type: "EXPENSE",
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(409);
	});
});

describe("updateCategory", () => {
	test(`hace PATCH ${CATEGORIES_ENDPOINT}/{id} parcial y devuelve la categoría`, async () => {
		const updated = { ...CATEGORY_FIXTURE, name: "Mercado", isActive: false };
		const payload: UpdateCategoryPayload = {
			name: "Mercado",
			parentId: null,
			isActive: false,
		};
		let body: unknown;
		let method: string | undefined;

		server.use(
			http.patch(
				apiUrl(`${CATEGORIES_ENDPOINT}/cat_1`),
				async ({ request }) => {
					method = request.method;
					body = await request.json();
					return success(updated);
				},
			),
		);

		const result = await updateCategory("cat_1", payload);

		expect(method).toBe("PATCH");
		expect(body).toEqual(payload);
		expect(result).toEqual(updated);
	});

	test("deja pasar el 400 CATEGORY_CYCLE_DETECTED", async () => {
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

		const error = await updateCategory("cat_1", {
			parentId: "cat_1",
		}).catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(400);
	});
});
