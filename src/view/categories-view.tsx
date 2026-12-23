"use client";

import { useState } from "react";

import { Button, Panel } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { CategoryForm } from "../features/movements/components/category-form";
import { CategoryTree } from "../features/movements/components/category-tree";
import { useCategories } from "../features/movements/hooks/use-categories";
import { useUpdateCategory } from "../features/movements/hooks/use-update-category";
import type { CategoryTreeNode } from "../features/movements/utils/types";

type FormState = { parentId?: string } | null;

/**
 * Vista de administración de categorías (S5): árbol por tipo, alta de
 * categoría o subcategoría y activación/desactivación con refresco del árbol.
 */
export default function CategoriesView() {
	const [formState, setFormState] = useState<FormState>(null);
	const { data, isPending, isError, error, refetch } = useCategories({
		includeInactive: true,
	});
	const updateCategory = useUpdateCategory();
	const items = data?.items ?? [];
	const tree = data?.tree ?? [];
	const pendingCategoryId = updateCategory.isPending
		? (updateCategory.variables?.id ?? null)
		: null;

	const openCreate = () => setFormState({});
	const closeForm = () => setFormState(null);

	const handleToggleActive = (category: CategoryTreeNode) => {
		updateCategory.mutate(
			{ id: category.id, payload: { isActive: !category.isActive } },
			{
				onSuccess: () =>
					showToast(
						category.isActive
							? "Categoría desactivada correctamente"
							: "Categoría activada correctamente",
						"success",
					),
				onError: (updateError) =>
					showToast(
						updateError.message ??
							Object.values(updateError.fieldErrors)[0] ??
							"No pudimos actualizar la categoría.",
						"error",
					),
			},
		);
	};

	return (
		<section className="flex flex-col gap-s-5">
			<div className="flex flex-wrap items-end justify-between gap-s-3">
				<div>
					<h2 className="text-page text-text-1">Categorías</h2>
					<p className="mt-1.5 text-body text-text-2">
						Organiza tus ingresos y gastos con categorías y subcategorías.
					</p>
				</div>
				<Button onClick={openCreate}>Nueva categoría</Button>
			</div>

			{formState ? (
				<CategoryForm
					key={formState.parentId ?? "create"}
					categories={items}
					parentId={formState.parentId}
					onCancel={closeForm}
					onSaved={closeForm}
				/>
			) : null}

			{isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						Cargando categorías…
					</output>
				</Panel>
			) : isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						{error?.message ?? "No pudimos cargar las categorías."}
					</p>
					<Button onClick={() => void refetch()}>Reintentar</Button>
				</Panel>
			) : items.length === 0 ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 py-s-8 text-center"
				>
					<h3 className="text-card text-text-1">Aún no tienes categorías</h3>
					<p className="max-w-md text-body text-text-2">
						Crea tu primera categoría para clasificar tus ingresos y gastos.
					</p>
					<Button onClick={openCreate}>Crear mi primera categoría</Button>
				</Panel>
			) : (
				<CategoryTree
					tree={tree}
					onCreateChild={(parent) => setFormState({ parentId: parent.id })}
					onToggleActive={handleToggleActive}
					pendingCategoryId={pendingCategoryId}
				/>
			)}
		</section>
	);
}
