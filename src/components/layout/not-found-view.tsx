import Link from "next/link";

/** Vista 404 dentro del AppShell: encabezado, explicación y regreso al panel. */
export function NotFoundView() {
	return (
		<section className="flex flex-1 flex-col items-center justify-center gap-s-4 py-s-8 text-center">
			<p className="text-display text-text-3">404</p>
			<div className="flex flex-col gap-s-2">
				<h2 className="text-page text-text-1">Página no encontrada</h2>
				<p className="text-body text-text-2">
					La ruta que buscas no existe o cambió de lugar.
				</p>
			</div>
			<Link
				href="/dashboard"
				className="inline-flex h-9 items-center justify-center rounded-input bg-accent px-s-4 text-small font-medium text-accent-on transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-accent-hover"
			>
				Volver al panel
			</Link>
		</section>
	);
}
