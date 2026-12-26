/**
 * Conversión de fechas date-only (`YYYY-MM-DD`) a instantes ISO en la zona
 * horaria del espacio (KAN-294). Una fecha elegida en el formulario representa
 * el día calendario en la zona del workspace, no medianoche UTC.
 */

export const DEFAULT_WORKSPACE_TIMEZONE = "America/Bogota";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts {
	year: number;
	month: number;
	day: number;
}

function isValidTimeZone(timeZone: string): boolean {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone });

		return true;
	} catch {
		return false;
	}
}

/** Zona válida o la del espacio por defecto si viene vacía o inválida. */
export function resolveTimeZone(timeZone?: string): string {
	return timeZone && isValidTimeZone(timeZone)
		? timeZone
		: DEFAULT_WORKSPACE_TIMEZONE;
}

function parseDateParts(value: string): DateParts | null {
	const match = DATE_ONLY.exec(value.trim());

	if (!match) {
		return null;
	}

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const probe = new Date(Date.UTC(year, month - 1, day));

	if (
		probe.getUTCFullYear() !== year ||
		probe.getUTCMonth() !== month - 1 ||
		probe.getUTCDate() !== day
	) {
		return null;
	}

	return { year, month, day };
}

/** Diferencia (ms) entre la hora de pared local y UTC en ese instante. */
function offsetMsAt(utcMs: number, timeZone: string): number {
	const formatter = new Intl.DateTimeFormat("en-US", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
	});
	const parts = formatter.formatToParts(new Date(utcMs));
	const value = (type: string) =>
		Number(parts.find((part) => part.type === type)?.value ?? 0);
	const wallAsUtc = Date.UTC(
		value("year"),
		value("month") - 1,
		value("day"),
		value("hour"),
		value("minute"),
		value("second"),
	);

	return wallAsUtc - utcMs;
}

/** Hora de pared (en `timeZone`) → instante UTC, con dos pasos por DST. */
function zonedWallTimeToUtcMs(parts: DateParts, timeZone: string): number {
	const naive = Date.UTC(parts.year, parts.month - 1, parts.day);
	let guess = naive;

	for (let attempt = 0; attempt < 3; attempt += 1) {
		const next = naive - offsetMsAt(guess, timeZone);

		if (next === guess) {
			break;
		}

		guess = next;
	}

	return guess;
}

/** `YYYY-MM-DD` → instante ISO del inicio del día (00:00) en la zona del espacio. */
export function dateOnlyToStartOfDayInstant(
	value: string,
	timeZone?: string,
): string | null {
	const parts = parseDateParts(value);

	if (!parts) {
		return null;
	}

	return new Date(
		zonedWallTimeToUtcMs(parts, resolveTimeZone(timeZone)),
	).toISOString();
}

/** `YYYY-MM-DD` → instante ISO del final del día (23:59:59.999) en la zona del espacio. */
export function dateOnlyToEndOfDayInstant(
	value: string,
	timeZone?: string,
): string | null {
	const parts = parseDateParts(value);

	if (!parts) {
		return null;
	}

	const zone = resolveTimeZone(timeZone);
	const nextDay = new Date(
		Date.UTC(parts.year, parts.month - 1, parts.day + 1),
	);

	return new Date(
		zonedWallTimeToUtcMs(
			{
				year: nextDay.getUTCFullYear(),
				month: nextDay.getUTCMonth() + 1,
				day: nextDay.getUTCDate(),
			},
			zone,
		) - 1,
	).toISOString();
}

/**
 * Instante ISO → fecha `YYYY-MM-DD` en la zona del espacio (KAN-294).
 *
 * Se usa al editar para mostrar la fecha elegida por el usuario, aunque el
 * instante guardado caiga en el día siguiente en UTC (fin de día local).
 */
export function instantToDateOnlyInTimeZone(
	isoInstant: string,
	timeZone?: string,
): string | null {
	const instant = new Date(isoInstant);

	if (Number.isNaN(instant.getTime())) {
		return null;
	}

	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: resolveTimeZone(timeZone),
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(instant);
	const value = (type: string) =>
		parts.find((part) => part.type === type)?.value ?? "";

	return `${value("year")}-${value("month")}-${value("day")}`;
}
