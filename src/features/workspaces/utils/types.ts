/** Espacio de trabajo actual tal como lo devuelve `GET /api/v1/workspaces/current`. */
export interface WorkspaceDetail {
	id: string;
	name: string;
	baseCurrency: string;
	timezone: string;
	role: string;
	createdAt: string;
}
