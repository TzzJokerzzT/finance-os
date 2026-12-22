"use client";

import {
	Description,
	Select as HeroSelect,
	Label,
	ListBox,
} from "@heroui/react";

import { classes } from "./classes";
import { FieldErrorText, FieldHintText } from "./field-support";

export interface SelectOption {
	id: string | number;
	label: string;
	/** Línea secundaria opcional dentro de la opción. */
	description?: string;
}

export interface SelectProps {
	label?: string;
	/** Nombre accesible cuando no hay etiqueta visible. */
	"aria-label"?: string;
	name?: string;
	options: readonly SelectOption[];
	placeholder?: string;
	value?: string | number | null;
	defaultValue?: string | number | null;
	onValueChange?: (value: string | number | null) => void;
	/** Ayuda bajo el campo; se oculta cuando hay error. */
	hint?: string;
	/** Mensaje de error: activa `isInvalid` y describe la causa. */
	error?: string;
	/** Motivo visible cuando el campo está deshabilitado. */
	disabledReason?: string;
	isRequired?: boolean;
	isDisabled?: boolean;
	className?: string;
}

/**
 * Select del sistema sobre HeroUI v3 (`Select` + `Select.Trigger` +
 * `Select.Popover` + `ListBox`): etiqueta, ayuda, error con causa y motivo de
 * deshabilitado, con el mismo contrato visual que `TextField`.
 */
export function Select({
	label,
	"aria-label": ariaLabel,
	name,
	options,
	placeholder,
	value,
	defaultValue,
	onValueChange,
	hint,
	error,
	disabledReason,
	isRequired = false,
	isDisabled = false,
	className,
}: SelectProps) {
	const hasError = Boolean(error);

	return (
		<HeroSelect
			aria-label={ariaLabel}
			name={name}
			placeholder={placeholder}
			value={value}
			defaultValue={defaultValue}
			onChange={(key) => onValueChange?.(key == null ? null : key)}
			isRequired={isRequired}
			isDisabled={isDisabled}
			isInvalid={hasError}
			className={classes("flex w-full flex-col gap-s-1", className)}
		>
			{label ? <Label className="text-micro text-text-2">{label}</Label> : null}
			<HeroSelect.Trigger className="flex h-9 w-full items-center justify-between gap-s-2 rounded-input border border-border bg-input-bg px-s-3 text-small text-text-1 focus-visible:ring-0">
				<HeroSelect.Value />
				<HeroSelect.Indicator />
			</HeroSelect.Trigger>
			{hasError && error ? (
				<FieldErrorText message={error} />
			) : hint ? (
				<FieldHintText>{hint}</FieldHintText>
			) : null}
			{isDisabled && disabledReason ? (
				<FieldHintText>{disabledReason}</FieldHintText>
			) : null}
			<HeroSelect.Popover>
				<ListBox>
					{options.map((option) => (
						<ListBox.Item
							key={option.id}
							id={option.id}
							textValue={option.label}
						>
							{option.description ? (
								<span className="flex flex-col">
									<Label>{option.label}</Label>
									<Description className="text-micro text-text-3">
										{option.description}
									</Description>
								</span>
							) : (
								option.label
							)}
							<ListBox.ItemIndicator />
						</ListBox.Item>
					))}
				</ListBox>
			</HeroSelect.Popover>
		</HeroSelect>
	);
}
