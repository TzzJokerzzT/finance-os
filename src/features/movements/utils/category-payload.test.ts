import { describe, expect, test } from "vitest";

import {
	toCreateCategoryPayload,
	toUpdateCategoryPayload,
} from "./category-payload";
import type { CategoryFormValues } from "./types";

const VALUES: CategoryFormValues = {
	name: "  Alimentación  ",
	type: "EXPENSE",
	parentId: "",
	isActive: true,
};

describe("toCreateCategoryPayload", () => {
	test("traduce nombre y tipo al contrato de POST sin padre si es raíz", () => {
		const payload = toCreateCategoryPayload(VALUES);

		expect(payload).toEqual({
			name: "Alimentación",
			type: "EXPENSE",
		});
		expect(payload).not.toHaveProperty("parentId");
		expect(payload).not.toHaveProperty("isActive");
	});

	test("incluye parentId cuando se crea una subcategoría", () => {
		expect(
			toCreateCategoryPayload({
				...VALUES,
				parentId: "  cat_parent  ",
			}),
		).toEqual({
			name: "Alimentación",
			type: "EXPENSE",
			parentId: "cat_parent",
		});
	});

	test("no muta los valores del formulario", () => {
		const values = { ...VALUES };

		toCreateCategoryPayload(values);

		expect(values).toEqual(VALUES);
	});
});

describe("toUpdateCategoryPayload", () => {
	test("envía nombre, padre null al limpiarlo e isActive", () => {
		const payload = toUpdateCategoryPayload({
			...VALUES,
			parentId: "   ",
			isActive: false,
		});

		expect(payload).toEqual({
			name: "Alimentación",
			parentId: null,
			isActive: false,
		});
		expect(payload).not.toHaveProperty("type");
	});

	test("envía el padre cuando viene definido", () => {
		expect(
			toUpdateCategoryPayload({
				...VALUES,
				parentId: "cat_parent",
				isActive: true,
			}),
		).toEqual({
			name: "Alimentación",
			parentId: "cat_parent",
			isActive: true,
		});
	});

	test("omite nombre vacío e isActive ausente", () => {
		expect(
			toUpdateCategoryPayload({
				...VALUES,
				name: "   ",
				parentId: "cat_parent",
				isActive: undefined,
			}),
		).toEqual({ parentId: "cat_parent" });
	});
});
