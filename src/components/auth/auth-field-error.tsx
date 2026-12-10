import type { ReactNode } from "react";
import { FieldError } from "@heroui/react";

/**
 * Mensaje de error de campo: texto con causa más un icono con `aria-hidden`, de
 * modo que el estado no dependa solo del color. HeroUI enlaza este `FieldError`
 * al input a través de `aria-describedby` cuando el campo es inválido.
 */
export function AuthFieldError({ children }: { children: ReactNode }) {
	return (
		<FieldError className="flex items-center gap-s-1 text-micro text-danger">
			<svg
				width="12"
				height="12"
				viewBox="0 0 16 16"
				fill="currentColor"
				aria-hidden="true"
				focusable="false"
				className="shrink-0"
			>
				<path d="M8 1.5 15 14H1L8 1.5Zm0 4.2a.8.8 0 0 0-.8.9l.3 2.9h1l.3-2.9a.8.8 0 0 0-.8-.9Zm0 6.6a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Z" />
			</svg>
			{children}
		</FieldError>
	);
}
