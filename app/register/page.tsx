import type { Metadata } from "next";

import RegisterView from "@/src/view/register-view";

export const metadata: Metadata = {
	title: "Crear cuenta",
	description:
		"Crea tu cuenta de FinanceOS y empieza a registrar tus finanzas.",
};

export default function RegisterPage() {
	return <RegisterView />;
}
