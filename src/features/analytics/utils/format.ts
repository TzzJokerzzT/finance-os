import { formatCop, formatPercent } from "@/src/components/ui";

import { DELTA_DIRECTION_LABELS, MONTH_SHORT_LABELS } from "./constants";
import type { MetricDeltaView } from "./types";

const DATE_PART = /^(\d{4})-(\d{2})-(\d{2})/;

/** Fecha `15 nov 2026` sin depender de la zona horaria del navegador. */
export function formatShortDate(iso: string): string {
	const match = DATE_PART.exec(iso);
	if (!match) {
		return iso;
	}

	const year = match[1];
	const monthIndex = Number(match[2]) - 1;
	const day = Number(match[3]);
	const monthLabel = MONTH_SHORT_LABELS[monthIndex];

	return monthLabel ? `${day} ${monthLabel} ${year}` : iso;
}

/** Clave `YYYY-MM` → `nov 2026`. */
export function formatMonthKey(month: string): string {
	const match = /^(\d{4})-(\d{2})/.exec(month);
	if (!match) {
		return month;
	}

	const monthIndex = Number(match[2]) - 1;
	const monthLabel = MONTH_SHORT_LABELS[monthIndex];

	return monthLabel ? `${monthLabel} ${match[1]}` : month;
}

export function formatSignedPercent(value: number | null): string {
	if (value === null) {
		return "sin base porcentual";
	}

	const sign = value > 0 ? "+" : "";
	return `${sign}${formatPercent(value)}`;
}

/** Variación textual con dirección, valor absoluto y porcentaje. */
export function formatDeltaText(delta: MetricDeltaView): string {
	return `${DELTA_DIRECTION_LABELS[delta.direction]} · ${formatCop(delta.absoluteDelta, { showSign: true })} (${formatSignedPercent(delta.percentageDelta)})`;
}
