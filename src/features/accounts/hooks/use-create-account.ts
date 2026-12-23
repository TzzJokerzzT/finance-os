"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createAccount } from "../services/account-service";
import { toAccountApiError } from "../utils/account-api-errors";
import type {
	Account,
	AccountApiError,
	CreateAccountPayload,
} from "../utils/types";
import { ACCOUNTS_QUERY_KEY } from "./use-accounts";

/**
 * Mutación de alta de cuenta (`POST /api/v1/accounts`).
 *
 * El error llega ya normalizado a `{ fieldErrors, message }` y, al crear, se
 * invalida toda la caché de cuentas para que el listado se refresque.
 */
export function useCreateAccount() {
	const queryClient = useQueryClient();

	return useMutation<Account, AccountApiError, CreateAccountPayload>({
		networkMode: "always",
		mutationFn: async (payload) => {
			try {
				return await createAccount(payload);
			} catch (error) {
				throw toAccountApiError(error);
			}
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
	});
}
