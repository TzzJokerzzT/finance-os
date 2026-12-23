"use client";

import { useMemo, useState } from "react";

import { Badge, Button, Panel, TextField } from "@/src/components/ui";
import { useAccounts } from "@/src/features/accounts/hooks/use-accounts";

import { GoalCard } from "../features/goals/components/goal-card";
import { GoalContributionDialog } from "../features/goals/components/goal-contribution-dialog";
import { GoalContributionsPanel } from "../features/goals/components/goal-contributions-panel";
import { GoalFormDialog } from "../features/goals/components/goal-form";
import { GoalSummary } from "../features/goals/components/goal-summary";
import { useGoals } from "../features/goals/hooks/use-goals";
import type { SavingsGoalView } from "../features/goals/utils/types";

type FormState =
	| { mode: "create" }
	| { mode: "edit"; goal: SavingsGoalView }
	| null;

function normalizeText(value: string): string {
	return value
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

function goalSubtitle(goals: readonly SavingsGoalView[]): string {
	const total = goals.length;
	const active = goals.filter((goal) => goal.status === "ACTIVE").length;
	const completed = goals.filter((goal) => goal.status === "COMPLETED").length;
	const metaNoun = total === 1 ? "meta" : "metas";
	const completedNoun = completed === 1 ? "cumplida" : "cumplidas";

	return `${total} ${metaNoun} · ${active} en curso · ${completed} ${completedNoun}`;
}

/**
 * Vista de metas de ahorro (S1, S3, S5, S7): resumen consolidado, tarjetas con
 * anillo de progreso y búsqueda por nombre, alta/edición de metas, registro de
 * aportes e historial de la meta seleccionada.
 */
export default function GoalsView() {
	const goalsQuery = useGoals();
	const accountsQuery = useAccounts({ includeInactive: true, limit: 100 });
	const [search, setSearch] = useState("");
	const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
	const [formState, setFormState] = useState<FormState>(null);
	const [contributionOpen, setContributionOpen] = useState(false);
	const [contributionGoalId, setContributionGoalId] = useState<
		string | undefined
	>(undefined);

	const items = goalsQuery.data?.items ?? [];
	const normalizedSearch = normalizeText(search.trim());
	const filteredItems = normalizedSearch
		? items.filter((goal) =>
				normalizeText(goal.name).includes(normalizedSearch),
			)
		: items;
	const selectedGoal = selectedGoalId
		? (filteredItems.find((goal) => goal.id === selectedGoalId) ?? null)
		: null;

	const accountNames = useMemo(() => {
		const names = new Map<string, string>();

		for (const account of accountsQuery.data?.items ?? []) {
			names.set(account.id, account.name);
		}

		return names;
	}, [accountsQuery.data]);

	const refreshGoals = () => {
		void goalsQuery.refetch();
	};

	const openContribution = (goalId?: string) => {
		setContributionGoalId(goalId);
		setContributionOpen(true);
	};

	const openCreate = () => setFormState({ mode: "create" });
	const closeForm = () => setFormState(null);

	return (
		<section className="flex flex-col gap-s-5">
			<div className="flex flex-wrap items-end justify-between gap-s-3">
				<div>
					<h2 className="text-page text-text-1">Metas de ahorro</h2>
					<p className="mt-1.5 text-body text-text-2">{goalSubtitle(items)}</p>
				</div>
				<div className="flex flex-wrap items-end gap-s-2">
					<div className="w-64">
						<TextField
							label="Buscar aportes"
							name="search"
							type="search"
							placeholder="Buscar aportes"
							value={search}
							onChange={setSearch}
						/>
					</div>
					<Button
						type="button"
						tone="secondary"
						onClick={() => openContribution()}
					>
						Registrar aporte
					</Button>
					<Button type="button" onClick={openCreate}>
						Nueva meta
					</Button>
				</div>
			</div>

			{goalsQuery.isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						Cargando metas de ahorro…
					</output>
				</Panel>
			) : goalsQuery.isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<Badge tone="danger">Error</Badge>
					<p className="text-body text-text-2">
						{goalsQuery.error?.message ??
							"No pudimos cargar las metas de ahorro."}
					</p>
					<Button
						type="button"
						tone="secondary"
						onClick={() => void goalsQuery.refetch()}
					>
						Reintentar
					</Button>
				</Panel>
			) : items.length === 0 ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						Aún no tienes metas de ahorro. Crea tu primera meta para empezar a
						ahorrar.
					</p>
					<Button type="button" tone="secondary" onClick={openCreate}>
						Crear meta
					</Button>
				</Panel>
			) : (
				<>
					<GoalSummary goals={items} />

					{filteredItems.length === 0 ? (
						<Panel as="section" className="text-center">
							<p className="text-body text-text-2">
								No encontramos metas de ahorro que coincidan con la búsqueda.
							</p>
						</Panel>
					) : (
						<div className="grid gap-s-4 md:grid-cols-2">
							{filteredItems.map((goal) => (
								<GoalCard
									key={goal.id}
									goal={goal}
									accountName={accountNames.get(goal.accountId)}
									onContribute={() => openContribution(goal.id)}
									onShowContributions={() => setSelectedGoalId(goal.id)}
									onEdit={() => setFormState({ mode: "edit", goal })}
									selected={selectedGoalId === goal.id}
								/>
							))}
						</div>
					)}

					{selectedGoal ? <GoalContributionsPanel goal={selectedGoal} /> : null}
				</>
			)}

			{formState ? (
				<GoalFormDialog
					key={formState.mode === "edit" ? formState.goal.id : "create"}
					open
					onOpenChange={(open) => {
						if (!open) {
							closeForm();
						}
					}}
					goal={formState.mode === "edit" ? formState.goal : null}
					onSaved={refreshGoals}
				/>
			) : null}

			<GoalContributionDialog
				open={contributionOpen}
				onOpenChange={(open) => {
					setContributionOpen(open);
					if (!open) {
						setContributionGoalId(undefined);
					}
				}}
				goals={items}
				defaultGoalId={contributionGoalId}
				onSaved={refreshGoals}
			/>
		</section>
	);
}
