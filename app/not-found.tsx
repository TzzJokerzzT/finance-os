import type { Metadata } from "next";

import { AppShell, NotFoundView } from "@/src/components/layout";

export const metadata: Metadata = {
	title: "Página no encontrada",
};

/** 404 global dentro del shell: conserva header y sidebar de la app. */
export default function NotFound() {
	return (
		<AppShell>
			<NotFoundView />
		</AppShell>
	);
}
