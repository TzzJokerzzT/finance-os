import type { Metadata } from "next";

import LoginView from "@/src/view/login-view";

export const metadata: Metadata = {
	title: "Entrar",
	description: "Accede a tus cuentas, presupuestos, deudas y metas.",
};

export default function LoginPage() {
	return <LoginView />;
}
