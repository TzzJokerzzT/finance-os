import { httpClient } from "@/src/services/http/client";

import type {
	CreateGoalContributionPayload,
	CreateGoalWithdrawalPayload,
	CreateSavingsGoalPayload,
	GoalContributionListData,
	GoalContributionView,
	SavingsGoalListData,
	SavingsGoalListParams,
	SavingsGoalView,
	UpdateSavingsGoalPayload,
} from "../utils/types";

/**
 * Servicios de metas de ahorro, aportes y retiros (S6): solo arman la
 * petición y desempaquetan `data.data`.
 *
 * Los errores de axios se dejan pasar tal cual; traducirlos a campos y aviso
 * es responsabilidad de los hooks, que conocen al formulario.
 */

export const GOALS_ENDPOINT = "/api/v1/savings-goals";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function goalPath(id: string): string {
	return `${GOALS_ENDPOINT}/${encodeURIComponent(id)}`;
}

/** `GET /api/v1/savings-goals` con filtro opcional de estado. */
export async function listGoals(
	params?: SavingsGoalListParams,
): Promise<SavingsGoalListData> {
	const { data } = await httpClient.get<ApiEnvelope<SavingsGoalListData>>(
		GOALS_ENDPOINT,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/savings-goals/{id}`. */
export async function getGoal(id: string): Promise<SavingsGoalView> {
	const { data } = await httpClient.get<ApiEnvelope<SavingsGoalView>>(
		goalPath(id),
	);

	return data.data;
}

/** `POST /api/v1/savings-goals`. */
export async function createGoal(
	payload: CreateSavingsGoalPayload,
): Promise<SavingsGoalView> {
	const { data } = await httpClient.post<ApiEnvelope<SavingsGoalView>>(
		GOALS_ENDPOINT,
		payload,
	);

	return data.data;
}

/** `PATCH /api/v1/savings-goals/{id}` parcial. */
export async function updateGoal(
	id: string,
	payload: UpdateSavingsGoalPayload,
): Promise<SavingsGoalView> {
	const { data } = await httpClient.patch<ApiEnvelope<SavingsGoalView>>(
		goalPath(id),
		payload,
	);

	return data.data;
}

/** `GET /api/v1/savings-goals/{id}/contributions`. */
export async function listGoalContributions(
	id: string,
): Promise<GoalContributionListData> {
	const { data } = await httpClient.get<ApiEnvelope<GoalContributionListData>>(
		`${goalPath(id)}/contributions`,
	);

	return data.data;
}

/** `POST /api/v1/savings-goals/{id}/contributions`. */
export async function createGoalContribution(
	id: string,
	payload: CreateGoalContributionPayload,
): Promise<GoalContributionView> {
	const { data } = await httpClient.post<ApiEnvelope<GoalContributionView>>(
		`${goalPath(id)}/contributions`,
		payload,
	);

	return data.data;
}

/** `POST /api/v1/savings-goals/{id}/withdrawals`. */
export async function createGoalWithdrawal(
	id: string,
	payload: CreateGoalWithdrawalPayload,
): Promise<GoalContributionView> {
	const { data } = await httpClient.post<ApiEnvelope<GoalContributionView>>(
		`${goalPath(id)}/withdrawals`,
		payload,
	);

	return data.data;
}
