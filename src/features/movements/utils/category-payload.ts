import type {
	CategoryFormValues,
	CreateCategoryPayload,
	UpdateCategoryPayload,
} from "./types";

function optionalText(value: string): string | undefined {
	const trimmed = value.trim();

	return trimmed ? trimmed : undefined;
}

/** Valores del formulario → cuerpo exacto de `POST /api/v1/categories`. */
export function toCreateCategoryPayload(
	values: CategoryFormValues,
): CreateCategoryPayload {
	const payload: CreateCategoryPayload = {
		name: values.name.trim(),
		type: values.type,
	};

	const parentId = optionalText(values.parentId);
	if (parentId) {
		payload.parentId = parentId;
	}

	return payload;
}

/** Valores del formulario → cuerpo parcial de `PATCH /api/v1/categories/{id}`. */
export function toUpdateCategoryPayload(
	values: CategoryFormValues,
): UpdateCategoryPayload {
	const payload: UpdateCategoryPayload = {};

	const name = optionalText(values.name);
	if (name) {
		payload.name = name;
	}

	// En un PATCH parcial, `null` devuelve la categoría a raíz; omitir la clave
	// dejaría intacto un padre que el formulario muestra vacío.
	payload.parentId = optionalText(values.parentId) ?? null;

	if (typeof values.isActive === "boolean") {
		payload.isActive = values.isActive;
	}

	return payload;
}
