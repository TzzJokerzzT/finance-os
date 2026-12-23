"use client";

import { valibotResolver } from "@hookform/resolvers/valibot";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import { Button, Panel, Select, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { useCreateCategory } from "../hooks/use-create-category";
import { toCreateCategoryPayload } from "../utils/category-payload";
import { categorySchema } from "../utils/category-schema";
import {
	CATEGORY_TYPE_OPTIONS,
	DEFAULT_CATEGORY_FORM_VALUES,
} from "../utils/constants";
import {
	CATEGORY_FIELDS,
	type Category,
	type CategoryFormValues,
	type CategoryType,
	type TransactionApiError,
} from "../utils/types";

const NO_PARENT_OPTION = { id: "", label: "Sin categoría padre" };

/** Mensaje visible cuando ya existe una hermana con el mismo nombre. */
export const DUPLICATE_CATEGORY_NAME_MESSAGE =
	"Ya existe una categoría con ese nombre";

type CategoryFormInput = InferInput<typeof categorySchema>;

export interface CategoryFormProps {
	/** Categorías actuales: opciones de padre y detección de duplicados. */
	categories: readonly Category[];
	/** Padre preseleccionado al crear una subcategoría. */
	parentId?: string;
	/** Tipo inicial cuando no hay padre seleccionado. */
	defaultType?: CategoryType;
	onCancel: () => void;
	onSaved: () => void;
}

/**
 * Formulario de alta de categoría con react-hook-form + valibot.
 *
 * El padre opcional solo ofrece categorías activas del mismo tipo; antes de
 * enviar se bloquea un nombre repetido entre hermanas (sin distinguir
 * mayúsculas) y los errores de campo del backend se pintan bajo cada campo.
 */
export function CategoryForm({
	categories,
	parentId,
	defaultType,
	onCancel,
	onSaved,
}: CategoryFormProps) {
	const selectedParent = parentId
		? categories.find((category) => category.id === parentId)
		: undefined;
	const initialType =
		selectedParent?.type ?? defaultType ?? DEFAULT_CATEGORY_FORM_VALUES.type;
	const defaultValues: CategoryFormValues = {
		...DEFAULT_CATEGORY_FORM_VALUES,
		type: initialType,
		parentId: selectedParent?.id ?? parentId ?? "",
	};

	const {
		control,
		handleSubmit,
		watch,
		setValue,
		getValues,
		setError,
		clearErrors,
		reset,
	} = useForm<CategoryFormInput, unknown, CategoryFormValues>({
		resolver: valibotResolver(categorySchema),
		criteriaMode: "all",
		defaultValues,
	});

	const createCategory = useCreateCategory();
	const isBusy = createCategory.isPending;
	const selectedType = watch("type");

	const parentOptions = [
		NO_PARENT_OPTION,
		...categories
			.filter((category) => category.isActive && category.type === selectedType)
			.map((category) => ({ id: category.id, label: category.name })),
	];

	const applyServerError = (error: TransactionApiError, fallback: string) => {
		const hasFieldErrors = Object.keys(error.fieldErrors).length > 0;

		for (const field of CATEGORY_FIELDS) {
			const message = error.fieldErrors[field];
			if (message) {
				setError(field, { type: "server", message });
			}
		}

		if (error.message) {
			showToast(error.message, "error");
		} else if (!hasFieldErrors) {
			showToast(fallback, "error");
		}
	};

	const onSubmit = (values: CategoryFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		const trimmedName = values.name.trim();
		const parentIdValue = values.parentId.trim() || null;
		const duplicate = categories.some(
			(category) =>
				category.type === values.type &&
				(category.parentId ?? null) === parentIdValue &&
				category.name.trim().toLowerCase() === trimmedName.toLowerCase(),
		);

		if (duplicate) {
			setError("name", {
				type: "manual",
				message: DUPLICATE_CATEGORY_NAME_MESSAGE,
			});
			return;
		}

		createCategory.mutate(toCreateCategoryPayload(values), {
			onSuccess: () => {
				reset(DEFAULT_CATEGORY_FORM_VALUES);
				showToast("Categoría creada correctamente", "success");
				onSaved();
			},
			onError: (error) =>
				applyServerError(error, "Error al crear la categoría"),
		});
	};

	return (
		<Panel as="section" className="flex flex-col gap-s-4">
			<div>
				<h3 className="text-card text-text-1">
					{selectedParent ? "Nueva subcategoría" : "Nueva categoría"}
				</h3>
				<p className="mt-1.5 text-body text-text-2">
					{selectedParent
						? `Se creará dentro de ${selectedParent.name}.`
						: "Clasifica tus ingresos y gastos con categorías propias."}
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
								label="Nombre"
								name={field.name}
								placeholder="Mercado"
								hint="Entre 2 y 80 caracteres."
								value={field.value ?? ""}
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
								options={CATEGORY_TYPE_OPTIONS}
								value={field.value}
								onValueChange={(value) => {
									if (typeof value !== "string") {
										return;
									}

									field.onChange(value);

									const currentParentId = getValues("parentId") ?? "";
									if (currentParentId) {
										const stillValid = categories.some(
											(category) =>
												category.id === currentParentId &&
												category.type === value &&
												category.isActive,
										);

										if (!stillValid) {
											setValue("parentId", "");
										}
									}
								}}
								error={fieldState.error?.message}
								isDisabled={isBusy}
							/>
						)}
					/>

					<Controller
						control={control}
						name="parentId"
						render={({ field, fieldState }) => (
							<Select
								label="Categoría padre"
								name={field.name}
								options={parentOptions}
								placeholder="Sin categoría padre"
								hint="Opcional. Solo se listan categorías activas del mismo tipo."
								value={field.value}
								onValueChange={(value) => {
									field.onChange(typeof value === "string" ? value : "");
								}}
								error={fieldState.error?.message}
								isDisabled={isBusy}
							/>
						)}
					/>
				</div>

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
						Crear categoría
					</Button>
				</div>
			</form>
		</Panel>
	);
}
