import * as v from "valibot";
import { describe, expect, test } from "vitest";

import { CATEGORY_NAME_MAX_LENGTH, categorySchema } from "./category-schema";
import type { CategoryFormValues } from "./types";

const VALID: CategoryFormValues = {
	name: "Alimentación",
	type: "EXPENSE",
	parentId: "",
	isActive: true,
};

function issues(values: unknown): Record<string, string> {
	const result = v.safeParse(categorySchema, values);

	if (result.success) {
		return {};
	}

	const messages: Record<string, string> = {};

	for (const issue of result.issues) {
		const path = v.getDotPath(issue);
		const field = path?.replace(/^\./, "").split(".")[0];
		if (field && !(field in messages)) {
			messages[field] = issue.message;
		}
	}

	return messages;
}

describe("categorySchema", () => {
	test("acepta una categoría válida y recorta el nombre", () => {
		expect(issues(VALID)).toEqual({});

		const result = v.safeParse(categorySchema, {
			...VALID,
			name: "  Alimentación  ",
			parentId: "  cat_parent  ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.name).toBe("Alimentación");
		expect(result.output.parentId).toBe("cat_parent");
	});

	test("acepta los dos tipos y padre opcional", () => {
		expect(issues({ ...VALID, type: "INCOME" })).toEqual({});
		expect(issues({ ...VALID, parentId: "" })).toEqual({});
		expect(issues({ ...VALID, parentId: "cat_parent" })).toEqual({});
	});

	test("rechaza un tipo inválido", () => {
		expect(issues({ ...VALID, type: "TRANSFER" })).toEqual({
			type: "Selecciona un tipo de categoría.",
		});
	});

	test("exige nombre y respeta el rango de 2 a 80 caracteres", () => {
		expect(issues({ ...VALID, name: "   " })).toEqual({
			name: "Escribe el nombre de la categoría.",
		});
		expect(issues({ ...VALID, name: "a" })).toEqual({
			name: "El nombre de la categoría debe tener al menos 2 caracteres.",
		});
		expect(
			issues({ ...VALID, name: "a".repeat(CATEGORY_NAME_MAX_LENGTH) }),
		).toEqual({});
		expect(
			issues({ ...VALID, name: "a".repeat(CATEGORY_NAME_MAX_LENGTH + 1) }),
		).toEqual({
			name: "El nombre de la categoría no puede superar los 80 caracteres.",
		});
	});

	test("acumula nombre y tipo inválidos", () => {
		expect(issues({ ...VALID, name: "", type: "LOAN" })).toEqual({
			name: "Escribe el nombre de la categoría.",
			type: "Selecciona un tipo de categoría.",
		});
	});
});
