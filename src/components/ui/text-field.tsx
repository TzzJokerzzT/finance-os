import {
	Description,
	FieldError,
	TextField as HeroTextField,
	Input,
	Label,
} from "@heroui/react";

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

export interface TextFieldProps {
	label: string;
	name: string;
	type?: "text" | "email" | "password" | "search" | "tel" | "url";
	inputMode?: "text" | "numeric" | "decimal";
	placeholder?: string;
	value?: string;
	defaultValue?: string;
	/** Ayuda bajo el campo; se oculta cuando hay error. */
	hint?: string;
	/** Mensaje de error: activa `isInvalid` y describe la causa. */
	error?: string;
	/** Motivo visible cuando el campo está deshabilitado. */
	disabledReason?: string;
	isRequired?: boolean;
	isDisabled?: boolean;
	className?: string;
	onChange?: (value: string) => void;
}

/**
 * Campo de texto del sistema sobre HeroUI v3: etiqueta, ayuda, error con causa
 * y motivo de deshabilitado. El foco visible lo aporta la regla global de 2 px;
 * los importes añaden cifras tabulares con `className="num"`.
 */
export function TextField({
	label,
	name,
	type = "text",
	inputMode,
	placeholder,
	value,
	defaultValue,
	hint,
	error,
	disabledReason,
	isRequired = false,
	isDisabled = false,
	className,
	onChange,
}: TextFieldProps) {
	const hasError = Boolean(error);

	return (
		<HeroTextField
			name={name}
			type={type}
			value={value}
			defaultValue={defaultValue}
			onChange={onChange}
			isRequired={isRequired}
			isDisabled={isDisabled}
			isInvalid={hasError}
			className={classes("flex w-full flex-col gap-s-1", className)}
		>
			<Label className="text-micro text-text-2">{label}</Label>
			<Input
				inputMode={inputMode}
				placeholder={placeholder}
				className="num text-small focus-visible:ring-0"
			/>
			{hasError ? (
				<FieldError className="flex items-center gap-s-1 text-micro text-danger">
					<ErrorIcon />
					{error}
				</FieldError>
			) : hint ? (
				<Description className="text-micro text-text-3">{hint}</Description>
			) : null}
			{isDisabled && disabledReason ? (
				<Description className="text-micro text-text-3">
					{disabledReason}
				</Description>
			) : null}
		</HeroTextField>
	);
}
