import { httpClient } from "@/src/services/http/client";

import type { WorkspaceDetail } from "../utils/types";

export const WORKSPACES_ENDPOINT = "/api/v1/workspaces";

interface ApiEnvelope<T> {
	status: "success" | "error";
	data: T;
	message: string;
}

/** `GET /api/v1/workspaces/current`: incluye la zona horaria del espacio. */
export async function getCurrentWorkspace(): Promise<WorkspaceDetail> {
	const { data } = await httpClient.get<ApiEnvelope<WorkspaceDetail>>(
		`${WORKSPACES_ENDPOINT}/current`,
	);

	return data.data;
}
