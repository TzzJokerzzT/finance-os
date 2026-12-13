import { classes } from "@/src/components/ui/classes";

import {
	PASSWORD_STRENGTH_LABEL,
	PASSWORD_STRENGTH_LEVEL,
} from "../utils/constants";
import { PASSWORD_MIN_LENGTH } from "../utils/register-schema";
import type { PasswordStrength as Strength } from "../utils/types";

const TONE: Record<Strength, { bar: string; text: string }> = {
	weak: { bar: "bg-danger", text: "text-danger" },
	fair: { bar: "bg-warning", text: "text-warning" },
	strong: { bar: "bg-success", text: "text-success" },
};

const SEGMENTS = [1, 2, 3] as const;

/** Palabra del medidor cuando todavía no hay nada escrito. */
export const EMPTY_STRENGTH_LABEL = "sin contraseña";

/**
 * Medidor de fuerza textual: tres tramos y la palabra que los explica, para que
 * el estado no se comunique solo con color. Comparte fila con el requisito
 * visible, que sale del mínimo del schema para no contradecir la regla que
 * realmente se aplica.
 */
export function PasswordStrengthMeter({
	strength,
}: {
	strength: Strength | null;
}) {
	const tone = strength ? TONE[strength] : null;
	const level = strength ? PASSWORD_STRENGTH_LEVEL[strength] : 0;

	return (
		<div className="flex items-center justify-between gap-s-3">
			<p className="text-micro text-text-3">
				Mínimo {PASSWORD_MIN_LENGTH} caracteres
			</p>
			<p
				className={classes(
					"flex items-center gap-s-2 text-micro",
					tone ? tone.text : "text-text-3",
				)}
			>
				<span aria-hidden="true" className="flex gap-[3px]">
					{SEGMENTS.map((segment) => (
						<span
							key={segment}
							className={classes(
								"h-[3px] w-s-4 rounded-pill",
								tone && segment <= level ? tone.bar : "bg-border",
							)}
						/>
					))}
				</span>
				<span>
					{strength ? PASSWORD_STRENGTH_LABEL[strength] : EMPTY_STRENGTH_LABEL}
				</span>
			</p>
		</div>
	);
}
