"use client";

import type { Ref } from "react";
import { useState } from "react";
import {
	Description,
	TextField as HeroTextField,
	Input,
	Label,
} from "@heroui/react";

import { AuthFieldError } from "@/src/components/auth/auth-field-error";
import { classes } from "@/src/components/ui/classes";

export interface AuthFieldProps {
	label: string;
	name: string;
	value: string;
	onChange: (value: string) => void;
	/** Atributo nativo de autocompletado: decide qué rellena el navegador. */
	autoComplete: string;
	type?: "text" | "email" | "password";
	/** Ayuda bajo el campo; se oculta cuando hay error. */
	hint?: string;
	/** Texto de ejemplo dentro del campo; nunca sustituye a la etiqueta. */
	placeholder?: string;
	/** Mensaje de error: activa `isInvalid` y describe la causa. */
	error?: string;
	isDisabled?: boolean;
	/** Añade la acción de texto «Mostrar» / «Ocultar» dentro del campo. */
	revealable?: boolean;
	/** Ref al `<input>` real, para llevar el foco al primer campo inválido. */
	inputRef?: Ref<HTMLInputElement>;
}

/**
 * Campo de los formularios de acceso y registro sobre HeroUI v3.
 *
 * Repite la anatomía de `src/components/ui/text-field` (etiqueta, ayuda, error
 * con causa) y añade lo que estos formularios necesitan y ese envoltorio todavía
 * no expone: `autoComplete`, `aria-required`, ref al input y la acción de texto
 * para mostrar la contraseña. El foco visible lo aporta la regla global de 2 px.
 */
export function AuthField({
	label,
	name,
	value,
	onChange,
	autoComplete,
	type = "text",
	hint,
	placeholder,
	error,
	isDisabled = false,
	revealable = false,
	inputRef,
}: AuthFieldProps) {
	const [isRevealed, setIsRevealed] = useState(false);
	const hasError = Boolean(error);
	const inputType = type === "password" && isRevealed ? "text" : type;

	return (
		<HeroTextField
			name={name}
			type={inputType}
			value={value}
			onChange={onChange}
			autoComplete={autoComplete}
			isInvalid={hasError}
			isDisabled={isDisabled}
			className="flex w-full flex-col gap-s-1"
		>
			<Label className="text-micro text-text-2">{label}</Label>
			<div className="relative">
				<Input
					ref={inputRef}
					fullWidth
					placeholder={placeholder}
					aria-required={true}
					className={classes(
						"text-small focus-visible:ring-0",
						revealable && "pr-20",
					)}
				/>
				{revealable && type === "password" ? (
					<button
						type="button"
						aria-pressed={isRevealed}
						disabled={isDisabled}
						onClick={() => setIsRevealed((current) => !current)}
						className="absolute inset-y-0 right-s-1 my-auto h-7 rounded-input px-s-2 text-micro text-text-2 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:text-text-1"
					>
						{isRevealed ? "Ocultar" : "Mostrar"}
					</button>
				) : null}
			</div>
			{hasError ? (
				<AuthFieldError>{error}</AuthFieldError>
			) : hint ? (
				<Description className="text-micro text-text-3">{hint}</Description>
			) : null}
		</HeroTextField>
	);
}
