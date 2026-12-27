"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Badge, Button, Panel } from "@/src/components/ui";

import { useAccounts } from "../features/accounts/hooks/use-accounts";
import { DraftsPanel } from "../features/movements/components/drafts-panel";
import { MovementDetailDialog } from "../features/movements/components/movement-detail-dialog";
import { MovementFormDialog } from "../features/movements/components/movement-form-dialog";
import { MovementsEmptyState } from "../features/movements/components/movements-empty-state";
import { MovementsFilters } from "../features/movements/components/movements-filters";
import { MovementsTable } from "../features/movements/components/movements-table";
import { useCategories } from "../features/movements/hooks/use-categories";
import { useTransactions } from "../features/movements/hooks/use-transactions";
import {
	TRANSACTION_STATUSES,
	TRANSACTION_TYPES,
} from "../features/movements/utils/constants";
import type {
	SortDirection,
	Transaction,
	TransactionListParams,
	TransactionSortBy,
	TransactionStatus,
	TransactionType,
} from "../features/movements/utils/types";
import { useWorkspaceTimezone } from "../features/workspaces/hooks/use-workspace";
import {
	dateOnlyToEndOfDayInstant,
	dateOnlyToStartOfDayInstant,
} from "../utils/zoned-date";

const MOVEMENTS_PATH = "/dashboard/movimientos";

interface SearchParamsReader {
	get(name: string): string | null;
}

interface MovementsUrlState {
	search: string;
	type: string;
	accountId: string;
	categoryId: string;
	status: string;
	from: string;
	to: string;
	sortBy: string;
	sortDir: string;
	limit: string;
	cursor: string;
}

function readUrlState(searchParams: SearchParamsReader): MovementsUrlState {
	return {
		search: searchParams.get("search") ?? "",
		type: searchParams.get("type") ?? "",
		accountId: searchParams.get("accountId") ?? "",
		categoryId: searchParams.get("categoryId") ?? "",
		status: searchParams.get("status") ?? "",
		from: searchParams.get("from") ?? "",
		to: searchParams.get("to") ?? "",
		sortBy: searchParams.get("sortBy") ?? "",
		sortDir: searchParams.get("sortDir") ?? "",
		limit: searchParams.get("limit") ?? "",
		cursor: searchParams.get("cursor") ?? "",
	};
}

function isTransactionType(value: string): value is TransactionType {
	return (TRANSACTION_TYPES as readonly string[]).includes(value);
}

function isTransactionStatus(value: string): value is TransactionStatus {
	return (TRANSACTION_STATUSES as readonly string[]).includes(value);
}

function isSortBy(value: string): value is TransactionSortBy {
	return value === "occurredAt" || value === "amount";
}

function isSortDir(value: string): value is SortDirection {
	return value === "asc" || value === "desc";
}

function isDateOnly(value: string): boolean {
	return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Convierte la query de la URL en los parámetros tipados de la API. */
function toListParams(
	state: MovementsUrlState,
	timeZone?: string,
): TransactionListParams {
	const params: TransactionListParams = {};
	const search = state.search.trim();

	if (search) {
		params.search = search;
	}

	if (isTransactionType(state.type)) {
		params.type = state.type;
	}

	if (state.accountId) {
		params.accountId = state.accountId;
	}

	if (state.categoryId) {
		params.categoryId = state.categoryId;
	}

	if (isTransactionStatus(state.status)) {
		params.status = state.status;
	}

	if (isDateOnly(state.from)) {
		const from = dateOnlyToStartOfDayInstant(state.from, timeZone);
		if (from) {
			params.from = from;
		}
	}

	if (isDateOnly(state.to)) {
		const to = dateOnlyToEndOfDayInstant(state.to, timeZone);
		if (to) {
			params.to = to;
		}
	}

	if (isSortBy(state.sortBy)) {
		params.sortBy = state.sortBy;
	}

	if (isSortDir(state.sortDir)) {
		params.sortDir = state.sortDir;
	}

	const limit = Number.parseInt(state.limit, 10);

	if (Number.isInteger(limit) && limit > 0) {
		params.limit = limit;
	}

	if (state.cursor) {
		params.cursor = state.cursor;
	}

	return params;
}

function toSearchParams(state: MovementsUrlState): URLSearchParams {
	const params = new URLSearchParams();

	if (state.search) params.set("search", state.search);
	if (state.type) params.set("type", state.type);
	if (state.accountId) params.set("accountId", state.accountId);
	if (state.categoryId) params.set("categoryId", state.categoryId);
	if (state.status) params.set("status", state.status);
	if (state.from) params.set("from", state.from);
	if (state.to) params.set("to", state.to);
	if (state.sortBy) params.set("sortBy", state.sortBy);
	if (state.sortDir) params.set("sortDir", state.sortDir);
	if (state.limit) params.set("limit", state.limit);
	if (state.cursor) params.set("cursor", state.cursor);

	return params;
}

function buildMovementsUrl(state: MovementsUrlState): string {
	const query = toSearchParams(state).toString();

	return query ? `${MOVEMENTS_PATH}?${query}` : MOVEMENTS_PATH;
}

function MovementsViewContent() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const urlState = readUrlState(searchParams);
	const timeZone = useWorkspaceTimezone();
	const listParams = toListParams(urlState, timeZone);
	const transactionsQuery = useTransactions(listParams);
	const accountsQuery = useAccounts({ includeInactive: true, limit: 100 });
	const categoriesQuery = useCategories({ includeInactive: true });

	const [formOpen, setFormOpen] = useState(false);
	const [formDraft, setFormDraft] = useState<Transaction | null>(null);
	const [detailId, setDetailId] = useState<string | null>(null);
	const [detailOpen, setDetailOpen] = useState(false);

	const filterSignature = [
		urlState.search,
		urlState.type,
		urlState.accountId,
		urlState.categoryId,
		urlState.status,
		urlState.from,
		urlState.to,
		urlState.sortBy,
		urlState.sortDir,
		urlState.limit,
	].join("\u0000");
	const [cursorHistoryState, setCursorHistoryState] = useState<{
		signature: string;
		history: string[];
	}>({ signature: filterSignature, history: [] });
	const cursorHistory =
		cursorHistoryState.signature === filterSignature
			? cursorHistoryState.history
			: [];

	const updateCursorHistory = (updater: (current: string[]) => string[]) => {
		setCursorHistoryState((previous) => {
			const current =
				previous.signature === filterSignature ? previous.history : [];

			return { signature: filterSignature, history: updater(current) };
		});
	};

	const navigate = (nextState: MovementsUrlState) => {
		router.replace(buildMovementsUrl(nextState));
	};

	const resetCursorHistory = () => {
		setCursorHistoryState({ signature: filterSignature, history: [] });
	};

	const updateFilters = (patch: Partial<MovementsUrlState>) => {
		resetCursorHistory();
		navigate({ ...urlState, ...patch, cursor: "" });
	};

	const clearFilters = () => {
		resetCursorHistory();
		navigate({
			...urlState,
			search: "",
			type: "",
			accountId: "",
			categoryId: "",
			status: "",
			from: "",
			to: "",
			cursor: "",
		});
	};

	const goNext = () => {
		const nextCursor = transactionsQuery.data?.nextCursor;

		if (!nextCursor) {
			return;
		}

		updateCursorHistory((history) => [...history, urlState.cursor]);
		navigate({ ...urlState, cursor: nextCursor });
	};

	const goPrevious = () => {
		if (cursorHistory.length === 0) {
			return;
		}

		const previousCursor = cursorHistory[cursorHistory.length - 1] ?? "";
		updateCursorHistory((history) => history.slice(0, -1));
		navigate({ ...urlState, cursor: previousCursor });
	};

	const openCreate = () => {
		setFormDraft(null);
		setFormOpen(true);
	};

	const handleFormOpenChange = (open: boolean) => {
		setFormOpen(open);

		if (!open) {
			setFormDraft(null);
		}
	};

	const openDetail = (transaction: Transaction) => {
		setDetailId(transaction.id);
		setDetailOpen(true);
	};

	const handleDetailOpenChange = (open: boolean) => {
		setDetailOpen(open);

		if (!open) {
			setDetailId(null);
		}
	};

	const accounts = accountsQuery.data?.items ?? [];
	const categories = categoriesQuery.data?.items ?? [];
	const items = transactionsQuery.data?.items ?? [];
	const hasNextPage = Boolean(transactionsQuery.data?.nextCursor);

	const filterValues = {
		search: urlState.search,
		type: urlState.type,
		accountId: urlState.accountId,
		categoryId: urlState.categoryId,
		from: urlState.from,
		to: urlState.to,
		sortBy: isSortBy(urlState.sortBy) ? urlState.sortBy : "occurredAt",
		sortDir: isSortDir(urlState.sortDir) ? urlState.sortDir : "desc",
	};

	return (
		<section className="flex flex-col gap-s-5">
			<div className="flex flex-wrap items-end justify-between gap-s-3">
				<div>
					<h2 className="text-page text-text-1">Movimientos</h2>
					<p className="mt-1.5 text-body text-text-2">
						Historial de transacciones con filtros, orden y paginación.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-s-2">
					<Link
						href="/dashboard/movimientos/categorias"
						className="rounded-input px-s-2 py-s-1 text-small text-text-2 underline-offset-2 hover:text-text-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
					>
						Categorías
					</Link>
					<Button type="button" onClick={openCreate}>
						Nuevo movimiento
					</Button>
				</div>
			</div>

			<DraftsPanel
				onEdit={(transaction) => {
					setFormDraft(transaction);
					setFormOpen(true);
				}}
			/>

			<MovementsFilters
				values={filterValues}
				accounts={accounts.map((account) => ({
					id: account.id,
					label: account.name,
				}))}
				categories={categories.map((category) => ({
					id: category.id,
					label: category.name,
				}))}
				onChange={updateFilters}
				onClear={clearFilters}
			/>

			{transactionsQuery.isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">Cargando</output>
				</Panel>
			) : transactionsQuery.isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<Badge tone="danger">Error</Badge>
					<p className="text-body text-text-2">
						{transactionsQuery.error?.message ??
							"No pudimos cargar los movimientos."}
					</p>
					<Button
						type="button"
						tone="secondary"
						onClick={() => void transactionsQuery.refetch()}
					>
						Reintentar
					</Button>
				</Panel>
			) : items.length === 0 ? (
				<MovementsEmptyState onClear={clearFilters} />
			) : (
				<>
					<MovementsTable
						transactions={items}
						accounts={accounts}
						categories={categories}
						onSelect={openDetail}
					/>
					<div className="flex flex-wrap items-center justify-between gap-s-3">
						<p className="text-small text-text-2">
							{hasNextPage
								? "Hay más movimientos disponibles."
								: "No hay más movimientos."}
						</p>
						<div className="flex gap-s-2">
							<Button
								type="button"
								tone="secondary"
								isDisabled={cursorHistory.length === 0}
								onClick={goPrevious}
							>
								Anterior
							</Button>
							<Button
								type="button"
								tone="secondary"
								isDisabled={!hasNextPage}
								onClick={goNext}
							>
								Siguiente
							</Button>
						</div>
					</div>
				</>
			)}

			{formOpen ? (
				<MovementFormDialog
					key={formDraft?.id ?? "new"}
					open={formOpen}
					onOpenChange={handleFormOpenChange}
					draft={formDraft}
				/>
			) : null}

			{detailOpen && detailId ? (
				<MovementDetailDialog
					transactionId={detailId}
					open={detailOpen}
					onOpenChange={handleDetailOpenChange}
				/>
			) : null}
		</section>
	);
}

/** Vista del historial de movimientos (S7/S8/S9/S12). */
export default function MovementsView() {
	return (
		<Suspense
			fallback={
				<Panel as="section">
					<output className="block text-body text-text-2">Cargando</output>
				</Panel>
			}
		>
			<MovementsViewContent />
		</Suspense>
	);
}
