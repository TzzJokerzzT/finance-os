"use client";

import { useMutation } from "@tanstack/react-query";

import { type LoginResponse, loginAccount } from "../services/login-service";
import { toLoginApiError } from "../utils/login-api-errors";
import type { LoginApiError, LoginPayload } from "../utils/types";

/**
 * Mutación de registro sobre TanStack Query.
 *
 * Expone el estado que el formulario necesita (`mutate`, `isPending`) y deja el
 * error ya normalizado a `{ fieldErrors, message }`, para que el componente no
 * conozca axios ni tenga que leer `error.response.data`.
 */
export function useLogin() {
	return useMutation<LoginResponse, LoginApiError, LoginPayload>({
		// Sin red, TanStack pausaría la mutación (su `networkMode` por defecto es
		// «online») y el formulario quedaría «enviando» indefinidamente, sin
		// aviso; con «always» la petición falla y el aviso cuenta la conexión.
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await loginAccount(payload);
			} catch (error) {
				throw toLoginApiError(error);
			}
		},
	});
}
