"use client";

import { useQuery } from "@tanstack/react-query";

import {
	DEFAULT_WORKSPACE_TIMEZONE,
	resolveTimeZone,
} from "@/src/utils/zoned-date";

import { getCurrentWorkspace } from "../services/workspace-service";
import type { WorkspaceDetail } from "../utils/types";

export const WORKSPACE_QUERY_KEY = ["workspace"] as const;

/** Espacio actual: fuente de la zona horaria para fechas de formularios y filtros. */
export function useWorkspace() {
	return useQuery<WorkspaceDetail, Error>({
		queryKey: WORKSPACE_QUERY_KEY,
		queryFn: getCurrentWorkspace,
		retry: false,
		staleTime: Number.POSITIVE_INFINITY,
	});
}

/** Zona horaria del espacio; mientras carga o si falla usa la del backend. */
export function useWorkspaceTimezone(): string {
	const query = useWorkspace();

	return query.data?.timezone
		? resolveTimeZone(query.data.timezone)
		: DEFAULT_WORKSPACE_TIMEZONE;
}
