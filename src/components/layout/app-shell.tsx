"use client";

import { type ReactNode, useState } from "react";

import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";

/**
 * Shell de la app principal: sidebar de 248 px y columna con header fijo más
 * el contenido de la ruta. Por debajo de `lg` el sidebar se abre como panel
 * deslizable sobre un fondo atenuado.
 */
export function AppShell({ children }: { children: ReactNode }) {
	const [menuOpen, setMenuOpen] = useState(false);

	const closeMenu = () => setMenuOpen(false);

	return (
		<div className="grid min-h-svh grid-cols-1 bg-app lg:grid-cols-[248px_minmax(0,1fr)]">
			<AppSidebar open={menuOpen} onNavigate={closeMenu} />

			{menuOpen ? (
				<button
					type="button"
					aria-label="Cerrar navegación"
					onClick={closeMenu}
					className="fixed inset-0 z-30 cursor-default bg-black/40 lg:hidden"
				/>
			) : null}

			<div className="flex min-w-0 flex-col">
				<AppHeader
					menuOpen={menuOpen}
					onToggleMenu={() => setMenuOpen((open) => !open)}
				/>
				<main className="flex min-w-0 flex-1 flex-col px-s-5 py-s-5 lg:px-s-7 lg:py-s-6">
					{children}
				</main>
			</div>
		</div>
	);
}
