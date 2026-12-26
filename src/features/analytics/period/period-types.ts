/** Presets de periodo aceptados por la API analítica y de reportes (S1). */
export const PERIOD_PRESETS = [
	"TODAY",
	"THIS_WEEK",
	"THIS_MONTH",
	"LAST_MONTH",
	"CURRENT_QUARTER",
	"CURRENT_YEAR",
	"CUSTOM",
] as const;

export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export const DEFAULT_PERIOD_PRESET: PeriodPreset = "THIS_MONTH";

export const PERIOD_PRESET_LABELS: Record<PeriodPreset, string> = {
	TODAY: "Hoy",
	THIS_WEEK: "Esta semana",
	THIS_MONTH: "Este mes",
	LAST_MONTH: "Mes anterior",
	CURRENT_QUARTER: "Trimestre actual",
	CURRENT_YEAR: "Año actual",
	CUSTOM: "Rango personalizado",
};

/** Selección de periodo compartida por dashboard, analítica y reportes (S1). */
export interface PeriodSelection {
	preset: PeriodPreset;
	from?: string;
	to?: string;
}

/** Nombres de los parámetros de URL del filtro global (S1). */
export const PERIOD_QUERY_PARAMS = {
	preset: "preset",
	from: "from",
	to: "to",
} as const;

export const PERIOD_SELECT_OPTIONS = PERIOD_PRESETS.map((preset) => ({
	id: preset,
	label: PERIOD_PRESET_LABELS[preset],
}));
