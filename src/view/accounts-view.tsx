"use client";

import { useState } from "react";

import { Button, Panel } from "@/src/components/ui";

import { AccountCard } from "../features/accounts/components/account-card";
import { AccountForm } from "../features/accounts/components/account-form";
import { AccountsEmptyState } from "../features/accounts/components/accounts-empty-state";
import { useAccounts } from "../features/accounts/hooks/use-accounts";
import type { Account } from "../features/accounts/utils/types";

/** Tamaño de página del listado (`limit`/`offset` de la API). */
const PAGE_SIZE = 20;

type FormState = { mode: "create" } | { mode: "edit"; account: Account } | null;

/**
 * Vista de cuentas (S1/S2/S4): listado paginado en tarjetas con saldo
 * calculado y tipo, estado vacío y formulario de alta/edición dentro de la
 * página, sin modal. Se piden también las cuentas inactivas para poder
 * reactivarlas desde su tarjeta.
 */
export default function AccountsView() {
	const [formState, setFormState] = useState<FormState>(null);
	const [offset, setOffset] = useState(0);
	const { data, isPending, isError, error, refetch } = useAccounts({
		includeInactive: true,
		limit: PAGE_SIZE,
		offset,
	});
	const items = data?.items ?? [];
	const pagination = data?.pagination;
	const hasPages = Boolean(pagination && pagination.total > pagination.limit);

	const openCreate = () => setFormState({ mode: "create" });
	const closeForm = () => setFormState(null);

	return (
		<section className="flex flex-col gap-s-5">
			<div className="flex flex-wrap items-end justify-between gap-s-3">
				<div>
					<h2 className="text-page text-text-1">Cuentas</h2>
					<p className="mt-1.5 text-body text-text-2">
						Administra tus cuentas y sigue su saldo calculado.
					</p>
				</div>
				<Button onClick={openCreate}>Nueva cuenta</Button>
			</div>

			{formState ? (
				<AccountForm
					key={formState.mode === "edit" ? formState.account.id : "create"}
					account={formState.mode === "edit" ? formState.account : undefined}
					onCancel={closeForm}
					onSaved={closeForm}
				/>
			) : null}

			{isPending ? (
				<Panel as="section">
					<output className="block text-body text-text-2">
						Cargando cuentas…
					</output>
				</Panel>
			) : isError ? (
				<Panel
					as="section"
					className="flex flex-col items-center gap-s-3 text-center"
				>
					<p className="text-body text-text-2">
						{error?.message ?? "No pudimos cargar las cuentas."}
					</p>
					<Button onClick={() => void refetch()}>Reintentar</Button>
				</Panel>
			) : items.length === 0 ? (
				<AccountsEmptyState onCreate={openCreate} />
			) : (
				<>
					<div className="grid gap-s-4 sm:grid-cols-2 xl:grid-cols-3">
						{items.map((account) => (
							<AccountCard
								key={account.id}
								account={account}
								onEdit={(selected) =>
									setFormState({ mode: "edit", account: selected })
								}
							/>
						))}
					</div>

					{hasPages && pagination ? (
						<div className="flex flex-wrap items-center justify-between gap-s-3">
							<p className="text-small text-text-2">
								{`Mostrando ${pagination.offset + 1}–${Math.min(
									pagination.offset + pagination.limit,
									pagination.total,
								)} de ${pagination.total} cuentas`}
							</p>
							<div className="flex gap-s-2">
								<Button
									tone="secondary"
									isDisabled={pagination.offset === 0}
									onClick={() =>
										setOffset(Math.max(0, pagination.offset - PAGE_SIZE))
									}
								>
									Anterior
								</Button>
								<Button
									tone="secondary"
									isDisabled={
										pagination.offset + pagination.limit >= pagination.total
									}
									onClick={() => setOffset(pagination.offset + PAGE_SIZE)}
								>
									Siguiente
								</Button>
							</div>
						</div>
					) : null}
				</>
			)}
		</section>
	);
}
