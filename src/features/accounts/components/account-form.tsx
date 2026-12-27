"use client";

import { Checkbox } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import { Button, Panel, Select, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { useWorkspaceTimezone } from "@/src/features/workspaces/hooks/use-workspace";

import { useCreateAccount } from "../hooks/use-create-account";
import { useUpdateAccount } from "../hooks/use-update-account";
import {
	toCreateAccountPayload,
	toUpdateAccountPayload,
} from "../utils/account-payload";
import { accountSchema } from "../utils/account-schema";
import {
	ACCOUNT_CURRENCIES,
	ACCOUNT_CURRENCY_OPTIONS,
	ACCOUNT_TYPE_OPTIONS,
	DEFAULT_ACCOUNT_FORM_VALUES,
} from "../utils/constants";
import {
	ACCOUNT_FIELDS,
	type Account,
	type AccountApiError,
	type AccountCurrency,
	type AccountFormValues,
} from "../utils/types";

const TYPE_OPTIONS = ACCOUNT_TYPE_OPTIONS.map(({ value, label }) => ({
	id: value,
	label,
}));

const CURRENCY_OPTIONS = ACCOUNT_CURRENCY_OPTIONS.map(({ value, label }) => ({
	id: value,
	label,
}));

const LOCKED_REASON = "No se puede cambiar después de crear la cuenta.";

type AccountFormInput = InferInput<typeof accountSchema>;

function toFormValues(account: Account): AccountFormValues {
	const currency = ACCOUNT_CURRENCIES.includes(
		account.currency as AccountCurrency,
	)
		? (account.currency as AccountCurrency)
		: "COP";

	return {
		name: account.name,
		institution: account.institution ?? "",
		type: account.type,
		currency,
		initialBalance: String(account.initialBalance),
		openedAt: account.openedAt.slice(0, 10),
		creditLimit:
			account.creditLimit === null ? "" : String(account.creditLimit),
		billingDay: account.billingDay === null ? "" : String(account.billingDay),
		paymentDueDay:
			account.paymentDueDay === null ? "" : String(account.paymentDueDay),
		isActive: account.isActive,
	};
}

/**
 * Formulario de alta y edición de cuentas sobre react-hook-form + valibot.
 *
 * El alta envía el cuerpo completo de `POST /api/v1/accounts`; la edición envía
 * el cuerpo parcial de `PATCH /api/v1/accounts/{id}` y bloquea los campos que
 * el contrato no permite cambiar. Los errores de campo del backend se pintan
 * bajo cada campo y el aviso general sale en un toast.
 */
export function AccountForm({
	account,
	onCancel,
	onSaved,
}: {
	account?: Account;
	onCancel: () => void;
	onSaved: () => void;
}) {
	const isEdit = Boolean(account);
	const defaultValues = account
		? toFormValues(account)
		: DEFAULT_ACCOUNT_FORM_VALUES;

	const { control, handleSubmit, watch, setError, clearErrors, reset } =
		useForm<AccountFormInput, unknown, AccountFormValues>({
			resolver: valibotResolver(accountSchema),
			criteriaMode: "all",
			defaultValues,
		});

	const createAccount = useCreateAccount();
	const updateAccount = useUpdateAccount();
	const timeZone = useWorkspaceTimezone();

	const isBusy = createAccount.isPending || updateAccount.isPending;
	const showCreditCardFields = watch("type") === "CREDIT_CARD";

	const applyServerError = (error: AccountApiError, fallback: string) => {
		if (error.message) {
			showToast(error.message, "error");
		} else if (Object.keys(error.fieldErrors).length === 0) {
			showToast(fallback, "error");
		}

		for (const field of ACCOUNT_FIELDS) {
			const message = error.fieldErrors[field];
			if (message) {
				setError(field, { type: "server", message });
			}
		}
	};

	const onSubmit = (values: AccountFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		if (account) {
			updateAccount.mutate(
				{ id: account.id, payload: toUpdateAccountPayload(values) },
				{
					onSuccess: () => {
						showToast("Cambios guardados correctamente", "success");
						onSaved();
					},
					onError: (error) =>
						applyServerError(error, "Error al guardar los cambios"),
				},
			);
			return;
		}

		createAccount.mutate(toCreateAccountPayload(values, timeZone), {
			onSuccess: () => {
				reset(DEFAULT_ACCOUNT_FORM_VALUES);
				showToast("Cuenta creada correctamente", "success");
				onSaved();
			},
			onError: (error) => applyServerError(error, "Error al crear la cuenta"),
		});
	};

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div>
				<h3 className="text-card text-text-1">
					{isEdit ? "Editar cuenta" : "Nueva cuenta"}
				</h3>
				<p className="mt-1.5 text-body text-text-2">
					{isEdit
						? "Actualiza los datos de la cuenta."
						: "Registra una cuenta para seguir su saldo dentro del workspace."}
				</p>
			</div>

			<form
				noValidate
				aria-busy={isBusy}
				onSubmit={handleSubmit(onSubmit)}
				className="flex flex-col gap-s-4"
			>
				<div className="grid gap-s-4 sm:grid-cols-2">
					<Controller
						control={control}
						name="name"
						render={({ field, fieldState }) => (
							<TextField
								label="Nombre de la cuenta"
								name={field.name}
								placeholder="Ahorro principal"
								value={field.value}
								onChange={field.onChange}
								error={fieldState.error?.message}
								isDisabled={isBusy}
							/>
						)}
					/>

					<Controller
						control={control}
						name="institution"
						render={({ field, fieldState }) => (
							<TextField
								label="Institución"
								name={field.name}
								placeholder="Bancolombia"
								value={field.value}
								onChange={field.onChange}
								error={fieldState.error?.message}
								isDisabled={isBusy}
							/>
						)}
					/>

					<Controller
						control={control}
						name="type"
						render={({ field, fieldState }) => (
							<Select
								label="Tipo"
								name={field.name}
								options={TYPE_OPTIONS}
								value={field.value}
								onValueChange={(value) => {
									if (typeof value === "string") {
										field.onChange(value);
									}
								}}
								error={fieldState.error?.message}
								isDisabled={isBusy || isEdit}
								disabledReason={isEdit ? LOCKED_REASON : undefined}
							/>
						)}
					/>

					<Controller
						control={control}
						name="currency"
						render={({ field, fieldState }) => (
							<Select
								label="Moneda"
								name={field.name}
								options={CURRENCY_OPTIONS}
								value={field.value}
								onValueChange={(value) => {
									if (typeof value === "string") {
										field.onChange(value);
									}
								}}
								error={fieldState.error?.message}
								isDisabled={isBusy || isEdit}
								disabledReason={isEdit ? LOCKED_REASON : undefined}
							/>
						)}
					/>

					<Controller
						control={control}
						name="initialBalance"
						render={({ field, fieldState }) => (
							<TextField
								label="Saldo inicial"
								name={field.name}
								inputMode="numeric"
								placeholder="1.500.000"
								hint="Entero en pesos, por ejemplo 1.500.000."
								value={field.value}
								onChange={field.onChange}
								error={fieldState.error?.message}
								isDisabled={isBusy || isEdit}
								disabledReason={isEdit ? LOCKED_REASON : undefined}
							/>
						)}
					/>

					<Controller
						control={control}
						name="openedAt"
						render={({ field, fieldState }) => (
							<TextField
								label="Fecha de apertura"
								name={field.name}
								placeholder="AAAA-MM-DD"
								hint="Formato AAAA-MM-DD, por ejemplo 2024-01-15."
								value={field.value}
								onChange={field.onChange}
								error={fieldState.error?.message}
								isDisabled={isBusy || isEdit}
								disabledReason={isEdit ? LOCKED_REASON : undefined}
							/>
						)}
					/>
				</div>

				{showCreditCardFields ? (
					<div className="grid gap-s-4 sm:grid-cols-3">
						<Controller
							control={control}
							name="creditLimit"
							render={({ field, fieldState }) => (
								<TextField
									label="Cupo de crédito"
									name={field.name}
									inputMode="numeric"
									placeholder="5.000.000"
									value={field.value}
									onChange={field.onChange}
									error={fieldState.error?.message}
									isDisabled={isBusy}
								/>
							)}
						/>

						<Controller
							control={control}
							name="billingDay"
							render={({ field, fieldState }) => (
								<TextField
									label="Día de facturación"
									name={field.name}
									inputMode="numeric"
									placeholder="15"
									value={field.value}
									onChange={field.onChange}
									error={fieldState.error?.message}
									isDisabled={isBusy}
								/>
							)}
						/>

						<Controller
							control={control}
							name="paymentDueDay"
							render={({ field, fieldState }) => (
								<TextField
									label="Día de pago"
									name={field.name}
									inputMode="numeric"
									placeholder="5"
									value={field.value}
									onChange={field.onChange}
									error={fieldState.error?.message}
									isDisabled={isBusy}
								/>
							)}
						/>
					</div>
				) : null}

				{isEdit ? (
					<Controller
						control={control}
						name="isActive"
						render={({ field }) => (
							<Checkbox
								name={field.name}
								inputRef={field.ref}
								isSelected={field.value ?? true}
								onChange={field.onChange}
								isDisabled={isBusy}
								className="items-start"
							>
								<Checkbox.Content className="text-small text-text-2">
									<Checkbox.Control>
										<Checkbox.Indicator />
									</Checkbox.Control>
									Cuenta activa
								</Checkbox.Content>
							</Checkbox>
						)}
					/>
				) : null}

				<p className="text-micro text-text-3">
					Nombre e institución son obligatorios.
				</p>

				<div className="flex flex-wrap justify-end gap-s-2">
					<Button
						type="button"
						tone="secondary"
						onClick={onCancel}
						isDisabled={isBusy}
					>
						Cancelar
					</Button>
					<Button type="submit" isLoading={isBusy}>
						{isEdit ? "Guardar cambios" : "Crear cuenta"}
					</Button>
				</div>
			</form>
		</Panel>
	);
}
