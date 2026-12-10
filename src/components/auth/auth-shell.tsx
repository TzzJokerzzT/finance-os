import type { ReactNode } from "react";

import { BrandLockup, ThemeSwitch } from "@/src/components/ui";

/**
 * Las tres líneas de valor del panel de marca. Es copy fijo de la especificación
 * de T12: no se reescribe aquí, se transcribe.
 */
const VALUE_LINES = [
	"Cada movimiento genera asientos balanceados",
	"Tus datos viven aislados por workspace",
	"Funciona sin conexión y sincroniza sin duplicar",
] as const;

/**
 * Shell de las pantallas de acceso: pantalla completa, sin sidebar, split de
 * dos columnas.
 *
 * - Izquierda: 46 %, `bg-sidebar`, borde derecho de 1 px, padding 48. Marca
 *   (símbolo 40 + wordmark), titular y tres líneas de valor con barra de 2 px
 *   en acento, y el pie `COP · America/Bogota`.
 * - Derecha: `bg-app`, switch de tema de tres estados en la esquina superior
 *   derecha y el formulario en una columna de 360 px centrada.
 * - Bajo 640 px la columna izquierda desaparece por completo: solo queda la
 *   marca pequeña y el formulario, que ocupa el ancho con padding 24.
 */
export function AuthShell({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-h-svh w-full bg-app">
			<aside
				aria-label="FinanceOS"
				className="hidden w-[46%] shrink-0 flex-col border-r border-border bg-sidebar p-s-8 sm:flex"
			>
				<BrandLockup size={40} />

				<div className="my-auto max-w-[46ch] py-s-8">
					<p className="max-w-[22ch] text-page text-text-1">
						Tus finanzas personales, en un solo lugar.
					</p>
					<ul className="mt-s-6 flex max-w-[38ch] flex-col gap-s-3">
						{VALUE_LINES.map((line) => (
							<li key={line} className="flex gap-s-3 text-body text-text-2">
								<span
									aria-hidden="true"
									className="w-[2px] shrink-0 self-stretch bg-accent"
								/>
								<span>{line}</span>
							</li>
						))}
					</ul>
				</div>

				<p className="text-micro text-text-3">COP · America/Bogota</p>
			</aside>

			<main className="flex min-w-0 flex-1 flex-col bg-app">
				<div className="flex items-center justify-between gap-s-4 p-s-5 sm:justify-end sm:p-s-6">
					<BrandLockup size={24} className="sm:hidden" />
					<ThemeSwitch />
				</div>

				<div className="flex flex-1 items-start justify-center px-s-5 pb-s-7 sm:items-center sm:px-s-6 sm:pb-s-6">
					<div className="w-full max-w-[360px]">{children}</div>
				</div>
			</main>
		</div>
	);
}
