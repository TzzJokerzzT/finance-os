import type { Metadata } from "next";

import { NotFoundView } from "@/src/components/layout";

export const metadata: Metadata = {
	title: "Página no encontrada",
};

/**
 * 404 de una subruta del dashboard: se renderiza bajo el layout del dashboard,
 * así que conserva `RouteGuard` (redirige a /login sin sesión) y `AppShell`.
 */
export default function DashboardNotFound() {
	return <NotFoundView />;
}
