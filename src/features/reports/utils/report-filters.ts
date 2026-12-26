import { toAnalyticsQuery } from "@/src/features/analytics/period/period-params";
import type { PeriodSelection } from "@/src/features/analytics/period/period-types";
import type { TransactionType } from "@/src/features/movements/utils/types";

import {
	DEFAULT_REPORT_FILTER_STATE,
	REPORT_YEAR_MAX,
	REPORT_YEAR_MIN,
} from "./constants";
import type {
	DebtStatus,
	GoalStatus,
	ReportFilterKey,
	ReportFilterState,
	ReportFilters,
} from "./types";

export { DEFAULT_REPORT_FILTER_STATE };

function parseYear(raw: string): number | undefined {
	const trimmed = raw.trim();

	if (!/^\d{4}$/.test(trimmed)) {
		return undefined;
	}

	const parsed = Number.parseInt(trimmed, 10);

	if (
		!Number.isInteger(parsed) ||
		parsed < REPORT_YEAR_MIN ||
		parsed > REPORT_YEAR_MAX
	) {
		return undefined;
	}

	return parsed;
}

/**
 * Convierte el estado de los controles + el periodo global al cuerpo de
 * filtros del contrato (S1/S3). Solo deja pasar las claves declaradas en
 * `allowedFilters` de la entrada del catálogo; el backend rechaza cualquier
 * filtro no permitido con `REPORT_INVALID_FILTERS`.
 */
export function buildReportFilters(
	allowedFilters: readonly ReportFilterKey[],
	state: ReportFilterState,
	period?: PeriodSelection,
): ReportFilters {
	const allowed = new Set<ReportFilterKey>(allowedFilters);
	const filters: ReportFilters = {};

	if (period) {
		const query = toAnalyticsQuery(period);

		if (allowed.has("preset") && query.preset) {
			filters.preset = query.preset;
		}
		if (allowed.has("from") && query.from) {
			filters.from = query.from;
		}
		if (allowed.has("to") && query.to) {
			filters.to = query.to;
		}
	}

	if (allowed.has("currency") && state.currency) {
		filters.currency = state.currency;
	}

	if (allowed.has("accountIds") && state.accountId) {
		filters.accountIds = [state.accountId];
	}

	if (allowed.has("categoryIds") && state.categoryId) {
		filters.categoryIds = [state.categoryId];
	}

	if (allowed.has("transactionTypes") && state.transactionType) {
		filters.transactionTypes = [state.transactionType as TransactionType];
	}

	if (allowed.has("asOf") && state.asOf) {
		filters.asOf = state.asOf;
	}

	if (allowed.has("includeInactive") && state.includeInactive) {
		filters.includeInactive = true;
	}

	if (allowed.has("debtId") && state.debtId.trim()) {
		filters.debtId = state.debtId.trim();
	}

	if (allowed.has("debtStatus") && state.debtStatus) {
		filters.debtStatus = state.debtStatus as DebtStatus;
	}

	if (allowed.has("goalStatus") && state.goalStatus) {
		filters.goalStatus = state.goalStatus as GoalStatus;
	}

	if (allowed.has("year")) {
		const year = parseYear(state.year);

		if (year !== undefined) {
			filters.year = year;
		}
	}

	return filters;
}
