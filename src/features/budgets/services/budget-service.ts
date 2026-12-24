import { httpClient } from "@/src/services/http/client";

import type {
	BudgetListData,
	BudgetListParams,
	BudgetProgressListData,
	BudgetProgressParams,
	BudgetProgressView,
	BudgetView,
	ClosedBudgetPeriodResponse,
	CloseExpiredBudgetPeriodsData,
	CreateBudgetPayload,
	UpdateBudgetPayload,
} from "../utils/types";

/**
 * Servicios de presupuestos (S10, S11): solo arman la petición y
 * desempaquetan `data.data`.
 *
 * Los errores de axios se dejan pasar tal cual; traducirlos a campos y aviso
 * es responsabilidad de los hooks, que conocen al formulario.
 */

export const BUDGETS_ENDPOINT = "/api/v1/budgets";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function budgetPath(id: string): string {
	return `${BUDGETS_ENDPOINT}/${encodeURIComponent(id)}`;
}

/** `GET /api/v1/budgets` con filtros de estado y categoría. */
export async function listBudgets(
	params?: BudgetListParams,
): Promise<BudgetListData> {
	const { data } = await httpClient.get<ApiEnvelope<BudgetListData>>(
		BUDGETS_ENDPOINT,
		{ params },
	);

	return data.data;
}

/** `POST /api/v1/budgets`. */
export async function createBudget(
	payload: CreateBudgetPayload,
): Promise<BudgetView> {
	const { data } = await httpClient.post<ApiEnvelope<BudgetView>>(
		BUDGETS_ENDPOINT,
		payload,
	);

	return data.data;
}

/** `GET /api/v1/budgets/{id}`. */
export async function getBudget(id: string): Promise<BudgetView> {
	const { data } = await httpClient.get<ApiEnvelope<BudgetView>>(
		budgetPath(id),
	);

	return data.data;
}

/** `PATCH /api/v1/budgets/{id}` parcial. */
export async function updateBudget(
	id: string,
	payload: UpdateBudgetPayload,
): Promise<BudgetView> {
	const { data } = await httpClient.patch<ApiEnvelope<BudgetView>>(
		budgetPath(id),
		payload,
	);

	return data.data;
}

/** `GET /api/v1/budgets/progress` con filtros de periodo. */
export async function getBudgetsProgress(
	params?: BudgetProgressParams,
): Promise<BudgetProgressListData> {
	const { data } = await httpClient.get<ApiEnvelope<BudgetProgressListData>>(
		`${BUDGETS_ENDPOINT}/progress`,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/budgets/{id}/progress`. */
export async function getBudgetProgress(
	id: string,
): Promise<BudgetProgressView> {
	const { data } = await httpClient.get<ApiEnvelope<BudgetProgressView>>(
		`${budgetPath(id)}/progress`,
	);

	return data.data;
}

/** `POST /api/v1/budgets/{id}/close-period` (idempotente). */
export async function closeBudgetPeriod(
	id: string,
): Promise<ClosedBudgetPeriodResponse> {
	const { data } = await httpClient.post<
		ApiEnvelope<ClosedBudgetPeriodResponse>
	>(`${budgetPath(id)}/close-period`);

	return data.data;
}

/** `POST /api/v1/budgets/close-expired-periods`. */
export async function closeExpiredBudgetPeriods(): Promise<CloseExpiredBudgetPeriodsData> {
	const { data } = await httpClient.post<
		ApiEnvelope<CloseExpiredBudgetPeriodsData>
	>(`${BUDGETS_ENDPOINT}/close-expired-periods`);

	return data.data;
}
