import { httpClient } from "@/src/services/http/client";

import type {
	AmortizationScheduleView,
	CreateDebtPayload,
	DebtListData,
	DebtListParams,
	DebtPaymentListData,
	DebtPaymentView,
	DebtView,
	ExtraPaymentSimulationView,
	RegisterDebtPaymentPayload,
	SimulateExtraPaymentsPayload,
	UpdateDebtPayload,
} from "../utils/types";

/**
 * Servicios de deudas y créditos (S10, S11): solo arman la petición y
 * desempaquetan `data.data`.
 *
 * Los errores de axios se dejan pasar tal cual; traducirlos a campos y aviso
 * es responsabilidad de los hooks, que conocen al formulario.
 */

export const DEBTS_ENDPOINT = "/api/v1/debts";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

function debtPath(id: string): string {
	return `${DEBTS_ENDPOINT}/${encodeURIComponent(id)}`;
}

/** `GET /api/v1/debts` con filtro opcional de estado. */
export async function listDebts(
	params?: DebtListParams,
): Promise<DebtListData> {
	const { data } = await httpClient.get<ApiEnvelope<DebtListData>>(
		DEBTS_ENDPOINT,
		{ params },
	);

	return data.data;
}

/** `GET /api/v1/debts/{id}`. */
export async function getDebt(id: string): Promise<DebtView> {
	const { data } = await httpClient.get<ApiEnvelope<DebtView>>(debtPath(id));

	return data.data;
}

/** `POST /api/v1/debts`. */
export async function createDebt(
	payload: CreateDebtPayload,
): Promise<DebtView> {
	const { data } = await httpClient.post<ApiEnvelope<DebtView>>(
		DEBTS_ENDPOINT,
		payload,
	);

	return data.data;
}

/** `PATCH /api/v1/debts/{id}` parcial. */
export async function updateDebt(
	id: string,
	payload: UpdateDebtPayload,
): Promise<DebtView> {
	const { data } = await httpClient.patch<ApiEnvelope<DebtView>>(
		debtPath(id),
		payload,
	);

	return data.data;
}

/** `GET /api/v1/debts/{id}/payments`. */
export async function listDebtPayments(
	id: string,
): Promise<DebtPaymentListData> {
	const { data } = await httpClient.get<ApiEnvelope<DebtPaymentListData>>(
		`${debtPath(id)}/payments`,
	);

	return data.data;
}

/** `POST /api/v1/debts/{id}/payments`. */
export async function registerDebtPayment(
	id: string,
	payload: RegisterDebtPaymentPayload,
): Promise<DebtPaymentView> {
	const { data } = await httpClient.post<ApiEnvelope<DebtPaymentView>>(
		`${debtPath(id)}/payments`,
		payload,
	);

	return data.data;
}

/** `GET /api/v1/debts/{id}/amortization`. */
export async function getDebtAmortization(
	id: string,
): Promise<AmortizationScheduleView> {
	const { data } = await httpClient.get<ApiEnvelope<AmortizationScheduleView>>(
		`${debtPath(id)}/amortization`,
	);

	return data.data;
}

/** `POST /api/v1/debts/{id}/simulate` (solo lectura). */
export async function simulateExtraPayments(
	id: string,
	payload: SimulateExtraPaymentsPayload,
): Promise<ExtraPaymentSimulationView> {
	const { data } = await httpClient.post<
		ApiEnvelope<ExtraPaymentSimulationView>
	>(`${debtPath(id)}/simulate`, payload);

	return data.data;
}
