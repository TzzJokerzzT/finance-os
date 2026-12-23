import type { Metadata } from "next";

import CategoriesView from "@/src/view/categories-view";

export const metadata: Metadata = {
	title: "Categorías",
	description: "Administra las categorías de ingresos y gastos.",
};

export default function CategoriesPage() {
	return <CategoriesView />;
}
