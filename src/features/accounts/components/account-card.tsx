import { Badge, Button, Money, Panel } from "@/src/components/ui";

import {
	ACCOUNT_CURRENCY_LABELS,
	ACCOUNT_TYPE_LABELS,
} from "../utils/constants";
import type { Account, AccountCurrency } from "../utils/types";

function currencyLabel(currency: string): string {
	return ACCOUNT_CURRENCY_LABELS[currency as AccountCurrency] ?? currency;
}

/**
 * Tarjeta de una cuenta: nombre, institución, tipo, saldo calculado y estado.
 * La moneda solo se muestra cuando no es COP, que es la moneda base.
 */
export function AccountCard({
	account,
	onEdit,
}: {
	account: Account;
	onEdit: (account: Account) => void;
}) {
	const typeLabel = ACCOUNT_TYPE_LABELS[account.type] ?? account.type;

	return (
		<Panel as="article" className="flex flex-col gap-s-3">
			<div className="flex items-start justify-between gap-s-3">
				<div className="min-w-0">
					<h3 className="truncate text-card text-text-1">{account.name}</h3>
					<p className="mt-0.5 truncate text-small text-text-2">
						{account.institution ?? "Sin institución"}
					</p>
				</div>
				<Badge tone={account.isActive ? "success" : "neutral"} showDot>
					{account.isActive ? "Activa" : "Inactiva"}
				</Badge>
			</div>

			<div className="flex flex-wrap items-center gap-s-2">
				<Badge tone="info">{typeLabel}</Badge>
				{account.currency !== "COP" ? (
					<Badge tone="neutral">{currencyLabel(account.currency)}</Badge>
				) : null}
			</div>

			<div>
				<p className="text-micro text-text-3">Saldo actual</p>
				<Money
					value={account.currentBalance}
					className="text-card font-semibold"
				/>
			</div>

			<div className="flex justify-end">
				<Button type="button" tone="secondary" onClick={() => onEdit(account)}>
					Editar
				</Button>
			</div>
		</Panel>
	);
}
