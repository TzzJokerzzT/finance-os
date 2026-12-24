import { TextField as HeroTextField, Input, Label } from "@heroui/react";

import { classes } from "./classes";
import { FieldErrorText, FieldHintText } from "./field-support";

export interface TextFieldProps {
	label: string;
	name: string;
	type?: "text" | "email" | "password" | "search" | "tel" | "url" | "date";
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
			{hasError && error ? (
				<FieldErrorText message={error} />
			) : hint ? (
				<FieldHintText>{hint}</FieldHintText>
			) : null}
			{isDisabled && disabledReason ? (
				<FieldHintText>{disabledReason}</FieldHintText>
			) : null}
		</HeroTextField>
	);
}
