import { LoaderCircle } from "lucide-react";

import { BrandMark } from "@/src/components/ui";

/**
 * Pantalla completa de carga previa al dashboard. Centra la marca, un
 * indicador animado y el texto anunciado; la regla global de `globals.css`
 * desactiva la animación cuando `prefers-reduced-motion` está activo.
 */
export function AppPreloader() {
	return (
		// biome-ignore lint/a11y/useSemanticElements: la pantalla de carga es una región de estado de toda la página, no un <output> de formulario.
		<div
			role="status"
			aria-live="polite"
			className="grid min-h-svh place-items-center bg-app px-s-5"
		>
			<div className="flex flex-col items-center gap-s-4 text-center">
				<BrandMark size={40} />
				<LoaderCircle
					size={20}
					strokeWidth={1.6}
					aria-hidden="true"
					className="animate-spin text-accent"
				/>
				<p className="text-small text-text-2">Cargando tu panel…</p>
			</div>
		</div>
	);
}
