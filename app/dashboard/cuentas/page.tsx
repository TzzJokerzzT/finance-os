import type { Metadata } from "next";

import AccountsView from "@/src/view/accounts-view";

export const metadata: Metadata = {
	title: "Cuentas",
	description: "Gestiona tus cuentas y sigue su saldo calculado.",
};

export default function AccountsPage() {
	return <AccountsView />;
}
