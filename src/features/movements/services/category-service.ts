import { httpClient } from "@/src/services/http/client";

import type {
	Category,
	CategoryListData,
	CategoryListParams,
	CreateCategoryPayload,
	UpdateCategoryPayload,
} from "../utils/types";

/**
 * Servicios de categorías (S11): solo arman la petición y desempaquetan
 * `data.data`. Los errores de axios se traducen en los hooks.
 */

export const CATEGORIES_ENDPOINT = "/api/v1/categories";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function categoryPath(id: string): string {
	return `${CATEGORIES_ENDPOINT}/${encodeURIComponent(id)}`;
}

/** `GET /api/v1/categories?type&includeInactive`. */
export async function listCategories(
	params?: CategoryListParams,
): Promise<CategoryListData> {
	const { data } = await httpClient.get<ApiEnvelope<CategoryListData>>(
		CATEGORIES_ENDPOINT,
		{ params },
	);

	return data.data;
}

/** `POST /api/v1/categories`. */
export async function createCategory(
	payload: CreateCategoryPayload,
): Promise<Category> {
	const { data } = await httpClient.post<ApiEnvelope<Category>>(
		CATEGORIES_ENDPOINT,
		payload,
	);

	return data.data;
}

/** `PATCH /api/v1/categories/{id}` parcial. */
export async function updateCategory(
	id: string,
	payload: UpdateCategoryPayload,
): Promise<Category> {
	const { data } = await httpClient.patch<ApiEnvelope<Category>>(
		categoryPath(id),
		payload,
	);

	return data.data;
}
