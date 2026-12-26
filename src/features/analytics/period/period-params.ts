import {
	DEFAULT_PERIOD_PRESET,
	PERIOD_PRESETS,
	type PeriodPreset,
	type PeriodSelection,
} from "./period-types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isPeriodPreset(value: unknown): value is PeriodPreset {
	return (
		typeof value === "string" &&
		(PERIOD_PRESETS as readonly string[]).includes(value)
	);
}

/** Fecha `YYYY-MM-DD` real (descarta 2025-02-30 y formatos raros). */
export function isValidIsoDate(value: string): boolean {
	if (!ISO_DATE.test(value)) {
		return false;
	}

	const [year, month, day] = value.split("-").map(Number);
	const probe = new Date(Date.UTC(year, month - 1, day));

	return (
		probe.getUTCFullYear() === year &&
		probe.getUTCMonth() === month - 1 &&
		probe.getUTCDate() === day
	);
}

export interface PeriodParamSource {
	preset?: string | null;
	from?: string | null;
	to?: string | null;
}

/**
 * Lee el periodo desde la URL. Un `CUSTOM` incompleto o invertido cae al preset
 * por defecto para no consultar con límites inválidos.
 */
export function parsePeriodParams(source: PeriodParamSource): PeriodSelection {
	const preset = isPeriodPreset(source.preset)
		? source.preset
		: DEFAULT_PERIOD_PRESET;

	if (preset !== "CUSTOM") {
		return { preset };
	}

	const from = source.from ?? "";
	const to = source.to ?? "";

	if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to) {
		return { preset: DEFAULT_PERIOD_PRESET };
	}

	return { preset: "CUSTOM", from, to };
}

/** Selección → parámetros de URL (solo `CUSTOM` lleva fechas). */
export function toPeriodSearchParams(
	selection: PeriodSelection,
): Record<string, string> {
	if (selection.preset === "CUSTOM" && selection.from && selection.to) {
		return { preset: "CUSTOM", from: selection.from, to: selection.to };
	}

	return { preset: selection.preset };
}

/** Selección → query de los endpoints analíticos y de reportes (S1). */
export function toAnalyticsQuery(selection: PeriodSelection): {
	preset: PeriodPreset;
	from?: string;
	to?: string;
} {
	if (selection.preset === "CUSTOM" && selection.from && selection.to) {
		return { preset: "CUSTOM", from: selection.from, to: selection.to };
	}

	return { preset: selection.preset };
}
