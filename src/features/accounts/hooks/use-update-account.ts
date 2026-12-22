"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateAccount } from "../services/account-service";
import { toAccountApiError } from "../utils/account-api-errors";
import type {
	Account,
	AccountApiError,
	UpdateAccountVariables,
} from "../utils/types";
import { ACCOUNTS_QUERY_KEY, accountDetailQueryKey } from "./use-accounts";

/**
 * Mutación de edición parcial (`PATCH /api/v1/accounts/{id}`).
 *
 * Actualiza el detalle en caché y invalida el prefijo `accounts`, que cubre el
 * listado y el propio detalle, para que cualquier vista activa se refresque.
 */
export function useUpdateAccount() {
	const queryClient = useQueryClient();

	return useMutation<Account, AccountApiError, UpdateAccountVariables>({
		networkMode: "always",
		mutationFn: async ({ id, payload }) => {
			try {
				return await updateAccount(id, payload);
			} catch (error) {
				throw toAccountApiError(error);
			}
		},
		onSuccess: (account, { id }) => {
			queryClient.setQueryData(accountDetailQueryKey(id), account);
			return queryClient.invalidateQueries({
				queryKey: ACCOUNTS_QUERY_KEY,
			});
		},
	});
}
