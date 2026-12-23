"use client";

import { useState } from "react";

import { Badge, Button, Panel } from "@/src/components/ui";

import type { CategoryTreeNode, CategoryType } from "../utils/types";

const TYPE_TABS: ReadonlyArray<{ id: CategoryType; label: string }> = [
	{ id: "INCOME", label: "Ingresos" },
	{ id: "EXPENSE", label: "Gastos" },
];

function filterByType(
	nodes: readonly CategoryTreeNode[],
	type: CategoryType,
): CategoryTreeNode[] {
	return nodes
		.filter((node) => node.type === type)
		.map((node) => ({
			...node,
			children: filterByType(node.children, type),
		}));
}

interface CategoryNodeProps {
	node: CategoryTreeNode;
	onCreateChild: (parent: CategoryTreeNode) => void;
	onToggleActive: (category: CategoryTreeNode) => void;
	pendingCategoryId?: string | null;
}

function CategoryNode({
	node,
	onCreateChild,
	onToggleActive,
	pendingCategoryId,
}: CategoryNodeProps) {
	const isPending = pendingCategoryId === node.id;

	return (
		<li>
			<div className="flex flex-wrap items-center justify-between gap-s-3">
				<div className="flex min-w-0 flex-wrap items-center gap-s-2">
					<span className="truncate text-body text-text-1">{node.name}</span>
					{!node.isActive ? (
						<Badge tone="neutral" showDot>
							Inactiva
						</Badge>
					) : null}
				</div>
				<div className="flex flex-wrap gap-s-2">
					<Button
						type="button"
						tone="secondary"
						onClick={() => onCreateChild(node)}
						isDisabled={isPending}
					>
						Agregar subcategoría
					</Button>
					<Button
						type="button"
						tone="secondary"
						isLoading={isPending}
						onClick={() => onToggleActive(node)}
					>
						{node.isActive ? "Desactivar" : "Activar"}
					</Button>
				</div>
			</div>

			{node.children.length > 0 ? (
				<ul
					aria-label={`Subcategorías de ${node.name}`}
					className="mt-s-3 flex flex-col gap-s-3 border-l border-border pl-s-4"
				>
					{node.children.map((child) => (
						<CategoryNode
							key={child.id}
							node={child}
							onCreateChild={onCreateChild}
							onToggleActive={onToggleActive}
							pendingCategoryId={pendingCategoryId}
						/>
					))}
				</ul>
			) : null}
		</li>
	);
}

export interface CategoryTreeProps {
	tree: readonly CategoryTreeNode[];
	onCreateChild: (parent: CategoryTreeNode) => void;
	onToggleActive: (category: CategoryTreeNode) => void;
	pendingCategoryId?: string | null;
}

/**
 * Árbol de categorías agrupado por tipo con pestañas «Ingresos» y «Gastos».
 *
 * Cada nodo muestra su nombre, la marca de inactiva cuando aplica y las
 * acciones de alta de subcategoría y activación/desactivación.
 */
export function CategoryTree({
	tree,
	onCreateChild,
	onToggleActive,
	pendingCategoryId,
}: CategoryTreeProps) {
	const [activeType, setActiveType] = useState<CategoryType>("EXPENSE");
	const visibleNodes = filterByType(tree, activeType);

	return (
		<div className="flex flex-col gap-s-4">
			<div
				role="tablist"
				aria-label="Tipo de categoría"
				className="flex flex-wrap gap-s-2"
			>
				{TYPE_TABS.map((tab) => {
					const isSelected = activeType === tab.id;

					return (
						<button
							key={tab.id}
							type="button"
							role="tab"
							aria-selected={isSelected}
							onClick={() => setActiveType(tab.id)}
							className={
								isSelected
									? "rounded-input border border-accent bg-accent/10 px-s-4 py-s-2 text-small font-medium text-text-1"
									: "rounded-input border border-border px-s-4 py-s-2 text-small font-medium text-text-2 hover:bg-surface-2"
							}
						>
							{tab.label}
						</button>
					);
				})}
			</div>

			<Panel as="section">
				{visibleNodes.length === 0 ? (
					<p className="text-body text-text-2">
						No hay categorías en esta sección.
					</p>
				) : (
					<ul className="flex flex-col gap-s-3">
						{visibleNodes.map((node) => (
							<CategoryNode
								key={node.id}
								node={node}
								onCreateChild={onCreateChild}
								onToggleActive={onToggleActive}
								pendingCategoryId={pendingCategoryId}
							/>
						))}
					</ul>
				)}
			</Panel>
		</div>
	);
}
