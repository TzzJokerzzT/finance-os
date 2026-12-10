"use client";

import { useMutation } from "@tanstack/react-query";

import {
	type RegisterResponse,
	registerAccount,
} from "../services/register-service";
import {
	type RegisterApiError,
	toRegisterApiError,
} from "../utils/register-api-errors";
import type { RegisterPayload } from "../utils/register-payload";

/**
 * Mutación de registro sobre TanStack Query.
 *
 * Expone el estado que el formulario necesita (`mutate`, `isPending`) y deja el
 * error ya normalizado a `{ fieldErrors, message }`, para que el componente no
 * conozca axios ni tenga que leer `error.response.data`.
 */
export function useRegister() {
	return useMutation<RegisterResponse, RegisterApiError, RegisterPayload>({
		// Sin red, TanStack pausaría la mutación (su `networkMode` por defecto es
		// «online») y el formulario quedaría «enviando» indefinidamente, sin
		// aviso; con «always» la petición falla y el aviso cuenta la conexión.
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await registerAccount(payload);
			} catch (error) {
				throw toRegisterApiError(error);
			}
		},
	});
}
