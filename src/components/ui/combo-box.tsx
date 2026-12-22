"use client";

import {
	Description,
	ComboBox as HeroComboBox,
	Input,
	Label,
	ListBox,
} from "@heroui/react";

import { classes } from "./classes";
import { FieldErrorText, FieldHintText } from "./field-support";
import type { SelectOption } from "./select";

export interface ComboBoxProps {
	label: string;
	name?: string;
	options: readonly SelectOption[];
	placeholder?: string;
	selectedKey?: string | number | null;
	defaultSelectedKey?: string | number | null;
	onSelectionChange?: (key: string | number | null) => void;
	inputValue?: string;
	defaultInputValue?: string;
	onInputChange?: (value: string) => void;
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
 * ComboBox del sistema sobre HeroUI v3 (`ComboBox` + `ComboBox.InputGroup` +
 * `ComboBox.Trigger` + `ListBox`): campo de texto con búsqueda sobre la lista,
 * etiqueta, ayuda, error con causa y motivo de deshabilitado.
 */
export function ComboBox({
	label,
	name,
	options,
	placeholder,
	selectedKey,
	defaultSelectedKey,
	onSelectionChange,
	inputValue,
	defaultInputValue,
	onInputChange,
	hint,
	error,
	disabledReason,
	isRequired = false,
	isDisabled = false,
	className,
}: ComboBoxProps) {
	const hasError = Boolean(error);

	return (
		<HeroComboBox
			name={name}
			selectedKey={selectedKey}
			defaultSelectedKey={defaultSelectedKey}
			onSelectionChange={(key) => onSelectionChange?.(key == null ? null : key)}
			inputValue={inputValue}
			defaultInputValue={defaultInputValue}
			onInputChange={onInputChange}
			isRequired={isRequired}
			isDisabled={isDisabled}
			isInvalid={hasError}
			className={classes("flex w-full flex-col gap-s-1", className)}
		>
			<Label className="text-micro text-text-2">{label}</Label>
			<HeroComboBox.InputGroup className="flex h-9 w-full items-center gap-s-2 rounded-input border border-border bg-input-bg px-s-3 focus-within:border-accent">
				<Input
					placeholder={placeholder}
					className="text-small text-text-1 placeholder:text-text-3 focus-visible:ring-0"
				/>
				<HeroComboBox.Trigger />
			</HeroComboBox.InputGroup>
			{hasError && error ? (
				<FieldErrorText message={error} />
			) : hint ? (
				<FieldHintText>{hint}</FieldHintText>
			) : null}
			{isDisabled && disabledReason ? (
				<FieldHintText>{disabledReason}</FieldHintText>
			) : null}
			<HeroComboBox.Popover>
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
			</HeroComboBox.Popover>
		</HeroComboBox>
	);
}
