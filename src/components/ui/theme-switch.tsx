"use client";

import { type ThemePreference, useTheme } from "@/src/lib/theme";

import { classes } from "./classes";

const OPTIONS: readonly { value: ThemePreference; label: string }[] = [
	{ value: "light", label: "Claro" },
	{ value: "dark", label: "Oscuro" },
	{ value: "system", label: "Sistema" },
];

/**
 * Selector de tema persistido en `localStorage` bajo `financeos-theme`.
 * El estado inicial es `system` en servidor y cliente, así que el HTML
 * hidrata sin diferencias; el efecto de montaje lee la preferencia real.
 */
export function ThemeSwitch({ className }: { className?: string }) {
	const { theme, setTheme } = useTheme();

	return (
		<fieldset
			className={classes(
				"m-0 inline-flex min-w-0 items-center gap-[2px] rounded-pill border border-border bg-surface-2 p-[3px]",
				className,
			)}
		>
			<legend className="sr-only">Tema</legend>
			{OPTIONS.map((option) => {
				const isActive = theme === option.value;

				return (
					<button
						key={option.value}
						type="button"
						aria-pressed={isActive}
						onClick={() => setTheme(option.value)}
						className={classes(
							"rounded-pill px-s-3 py-1.5 text-micro transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
							isActive
								? "bg-surface-3 text-text-1 shadow-[inset_0_0_0_1px_var(--border-strong)]"
								: "text-text-2 hover:text-text-1",
						)}
					>
						{option.label}
					</button>
				);
			})}
		</fieldset>
	);
}
