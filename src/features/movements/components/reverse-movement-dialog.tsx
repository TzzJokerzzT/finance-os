"use client";

import { useEffect, useRef } from "react";
import { Modal } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Controller, useForm } from "react-hook-form";
import type { InferInput } from "valibot";

import { Button, TextField } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";

import { useReverseTransaction } from "../hooks/use-reverse-transaction";
import { DEFAULT_REVERSE_TRANSACTION_FORM_VALUES } from "../utils/constants";
import { toReverseTransactionPayload } from "../utils/transaction-payload";
import { reverseTransactionSchema } from "../utils/transaction-schema";
import type {
	ReverseTransactionFormValues,
	Transaction,
	TransactionApiError,
} from "../utils/types";

const CONFIRMATION_COPY =
	"Se crea el asiento inverso y el original queda marcado como revertido. No se borra nada del libro.";

function createIdempotencyKey(): string {
	if (
		typeof crypto !== "undefined" &&
		typeof crypto.randomUUID === "function"
	) {
		return crypto.randomUUID();
	}

	return `rev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type ReverseFormInput = InferInput<typeof reverseTransactionSchema>;

/**
 * Confirmación de reversión con motivo (S7/S9/S11).
 *
 * Envía el cuerpo `{ reason, idempotencyKey? }` por `POST
 * /api/v1/transactions/{id}/reverse`; el error de campo del backend se pinta
 * bajo «Motivo» y el aviso general sale en un toast.
 */
export function ReverseMovementDialog({
	transaction,
	open,
	onOpenChange,
	onReversed,
}: {
	transaction: Transaction;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onReversed?: () => void;
}) {
	const reverseTransaction = useReverseTransaction();
	const isBusy = reverseTransaction.isPending;
	const idempotencyKeyRef = useRef<string | null>(null);

	const { control, handleSubmit, setError, clearErrors, reset } = useForm<
		ReverseFormInput,
		unknown,
		ReverseTransactionFormValues
	>({
		resolver: valibotResolver(reverseTransactionSchema),
		criteriaMode: "all",
		defaultValues: DEFAULT_REVERSE_TRANSACTION_FORM_VALUES,
	});

	useEffect(() => {
		if (open) {
			reset(DEFAULT_REVERSE_TRANSACTION_FORM_VALUES);
			idempotencyKeyRef.current = null;
		}
	}, [open, reset]);

	const handleOpenChange = (nextOpen: boolean) => {
		if (!nextOpen && isBusy) {
			return;
		}

		onOpenChange(nextOpen);
	};

	const applyServerError = (error: TransactionApiError) => {
		if (error.message) {
			showToast(error.message, "error");
		} else if (Object.keys(error.fieldErrors).length === 0) {
			showToast("No pudimos revertir el movimiento.", "error");
		}

		const reasonError = error.fieldErrors.reason;
		if (reasonError) {
			setError("reason", { type: "server", message: reasonError });
		}
	};

	const onSubmit = (values: ReverseTransactionFormValues) => {
		if (isBusy) {
			return;
		}

		clearErrors();

		if (!idempotencyKeyRef.current) {
			idempotencyKeyRef.current = createIdempotencyKey();
		}

		reverseTransaction.mutate(
			{
				id: transaction.id,
				payload: toReverseTransactionPayload({
					...values,
					idempotencyKey: idempotencyKeyRef.current,
				}),
			},
			{
				onSuccess: () => {
					reset(DEFAULT_REVERSE_TRANSACTION_FORM_VALUES);
					idempotencyKeyRef.current = null;
					showToast("Movimiento revertido correctamente", "success");
					onReversed?.();
					onOpenChange(false);
				},
				onError: applyServerError,
			},
		);
	};

	return (
		<Modal.Backdrop isOpen={open} onOpenChange={handleOpenChange}>
			<Modal.Container placement="center">
				<Modal.Dialog
					className="sm:max-w-[440px]"
					aria-describedby="reverse-movement-description"
				>
					<Modal.CloseTrigger aria-label="Cerrar el diálogo" />
					<form
						onSubmit={handleSubmit(onSubmit)}
						noValidate
						aria-busy={isBusy}
						className="flex min-h-0 max-h-[calc(100dvh-2rem)] flex-1 flex-col gap-s-4"
					>
						<Modal.Header>
							<Modal.Heading>Revertir movimiento</Modal.Heading>
							<p
								id="reverse-movement-description"
								className="text-small text-text-2"
							>
								{CONFIRMATION_COPY}
							</p>
						</Modal.Header>
						<Modal.Body className="min-h-0 flex-1 overflow-y-auto">
							<Controller
								control={control}
								name="reason"
								render={({ field, fieldState }) => (
									<TextField
										label="Motivo"
										name={field.name}
										placeholder="Cargo duplicado"
										hint="Explica por qué se revierte el movimiento (2 a 240 caracteres)."
										value={field.value ?? ""}
										onChange={field.onChange}
										error={fieldState.error?.message}
										isRequired
										isDisabled={isBusy}
									/>
								)}
							/>
						</Modal.Body>
						<Modal.Footer>
							<Button
								type="button"
								tone="secondary"
								onClick={() => handleOpenChange(false)}
								isDisabled={isBusy}
							>
								Cancelar
							</Button>
							<Button
								type="submit"
								tone="danger"
								isLoading={isBusy}
								isDisabled={isBusy}
							>
								Revertir movimiento
							</Button>
						</Modal.Footer>
					</form>
				</Modal.Dialog>
			</Modal.Container>
		</Modal.Backdrop>
	);
}
