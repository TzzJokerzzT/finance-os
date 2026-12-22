import type { ReactNode } from "react";
import { Description, FieldError } from "@heroui/react";

import { classes } from "./classes";

function ErrorIcon() {
	return (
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
	);
}

/** Mensaje de error de campo: icono + causa en `--danger`. */
export function FieldErrorText({ message }: { message: string }) {
	return (
		<FieldError className="flex items-center gap-s-1 text-micro text-danger">
			<ErrorIcon />
			{message}
		</FieldError>
	);
}

/** Ayuda o motivo de deshabilitado bajo el campo, en `--text-3`. */
export function FieldHintText({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<Description className={classes("text-micro text-text-3", className)}>
			{children}
		</Description>
	);
}
