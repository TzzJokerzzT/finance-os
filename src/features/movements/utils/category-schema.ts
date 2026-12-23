import * as v from "valibot";

import { CATEGORY_TYPES } from "./constants";

/**
 * Schema del formulario de alta y edición de categorías (S11).
 *
 * El backend exige nombres de 2 a 80 caracteres y un tipo INCOME/EXPENSE; el
 * padre es opcional (vacío = categoría raíz).
 */

export const CATEGORY_NAME_MIN_LENGTH = 2;
export const CATEGORY_NAME_MAX_LENGTH = 80;

const nameSchema = v.pipe(
	v.string("Escribe el nombre de la categoría."),
	v.trim(),
	v.nonEmpty("Escribe el nombre de la categoría."),
	v.minLength(
		CATEGORY_NAME_MIN_LENGTH,
		`El nombre de la categoría debe tener al menos ${CATEGORY_NAME_MIN_LENGTH} caracteres.`,
	),
	v.maxLength(
		CATEGORY_NAME_MAX_LENGTH,
		`El nombre de la categoría no puede superar los ${CATEGORY_NAME_MAX_LENGTH} caracteres.`,
	),
);

const parentIdSchema = v.optional(
	v.pipe(v.string("Selecciona una categoría padre válida."), v.trim()),
	"",
);

export const categorySchema = v.object({
	name: nameSchema,
	type: v.picklist(CATEGORY_TYPES, "Selecciona un tipo de categoría."),
	parentId: parentIdSchema,
	isActive: v.optional(v.boolean("Indica si la categoría está activa.")),
});
