import type { PeriodPreset } from "@/src/features/analytics/period/period-types";
import type { TransactionType } from "@/src/features/movements/utils/types";

export const REPORT_TYPES = [
	"TRANSACTIONS",
	"INCOME_EXPENSES",
	"BALANCES",
	"FINANCIAL_SUMMARY",
	"DEBTS",
	"DEBT_AMORTIZATION",
	"SAVINGS_GOALS",
	"ANNUAL_CONSOLIDATED",
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_FORMATS = ["XLSX", "PDF"] as const;

export type ReportFormat = (typeof REPORT_FORMATS)[number];

export type ReportExportStatus = "READY" | "EXPIRED" | "FAILED";

export type DebtStatus = "ACTIVE" | "PAID_OFF" | "CANCELLED";

export type GoalStatus = "ACTIVE" | "COMPLETED" | "PAUSED" | "CANCELLED";

export type ReportFilterKey =
	| "preset"
	| "from"
	| "to"
	| "asOf"
	| "year"
	| "currency"
	| "accountIds"
	| "categoryIds"
	| "transactionTypes"
	| "debtId"
	| "debtStatus"
	| "goalStatus"
	| "includeInactive";

export interface ReportFilters {
	preset?: PeriodPreset;
	from?: string;
	to?: string;
	asOf?: string;
	year?: number;
	currency?: string;
	accountIds?: string[];
	categoryIds?: string[];
	transactionTypes?: TransactionType[];
	debtId?: string;
	debtStatus?: DebtStatus;
	goalStatus?: GoalStatus;
	includeInactive?: boolean;
}

export interface ReportLimits {
	maxRows: number;
	maxRangeDays: number;
	retentionDays: number;
	presignedUrlTtlSeconds: number;
}

export type ReportColumnType =
	| "text"
	| "date"
	| "datetime"
	| "money"
	| "integer"
	| "percent";

export interface ReportColumnDefinition {
	key: string;
	header: string;
	type: ReportColumnType;
	currencyKey?: string;
	width?: number;
	align?: "left" | "right" | "center";
}

export type ReportRowValue = string | number | boolean | null | undefined;

export type ReportRow = Record<string, ReportRowValue>;

export interface ReportCatalogEntry {
	type: ReportType;
	slug: string;
	name: string;
	description: string;
	supportedFormats: readonly ReportFormat[];
	allowedFilters: readonly ReportFilterKey[];
	requiresPeriod: boolean;
	requiresYear: boolean;
	columns: readonly ReportColumnDefinition[];
}

export interface ReportCatalogView {
	limits: ReportLimits;
	reports: readonly ReportCatalogEntry[];
}

export interface ReportCurrencyTotals {
	currency: string;
	metrics: Record<string, number>;
}

export interface ReportAppliedFilter {
	key: string;
	label: string;
	value: string;
}

export interface ReportPreviewPeriod {
	from: string;
	to: string;
	fromLocalDate: string;
	toLocalDate: string;
	label: string;
}

export interface ReportPreviewSectionView {
	key: string;
	title: string;
	rowCount: number;
	columns: readonly ReportColumnDefinition[];
	sampleRows: readonly ReportRow[];
}

export interface ReportPreviewView {
	reportType: ReportType;
	title: string;
	period: ReportPreviewPeriod | null;
	asOf: string | null;
	year: number | null;
	appliedFilters: readonly ReportAppliedFilter[];
	rowCount: number;
	maxRows: number;
	exceedsLimit: boolean;
	limitMessage: string | null;
	totalsByCurrency: readonly ReportCurrencyTotals[];
	sections: readonly ReportPreviewSectionView[];
}

export interface ReportExportAuthorView {
	id: string;
	displayName: string | null;
	email: string | null;
}

export interface ReportExportSummary {
	rowCount: number;
	totalsByCurrency: readonly ReportCurrencyTotals[];
}

export interface ReportExportItemView {
	id: string;
	reportType: ReportType;
	format: ReportFormat;
	status: ReportExportStatus;
	filename: string;
	contentType: string;
	sizeBytes: number;
	rowCount: number;
	filters: ReportFilters;
	summary: ReportExportSummary;
	periodFrom: string | null;
	periodTo: string | null;
	year: number | null;
	regeneratedFromId: string | null;
	createdBy: ReportExportAuthorView | null;
	expiresAt: string;
	createdAt: string;
	canDownload: boolean;
	canRegenerate: boolean;
}

export interface ReportExportCreatedView extends ReportExportItemView {
	downloadUrl: string;
	downloadUrlExpiresAt: string;
}

export interface ReportExportDownloadView {
	exportId: string;
	filename: string;
	contentType: string;
	sizeBytes: number;
	downloadUrl: string;
	downloadUrlExpiresAt: string;
}

export interface ReportExportHistoryView {
	total: number;
	limit: number;
	offset: number;
	items: ReportExportItemView[];
}

export interface ReportListExportsParams {
	reportType?: ReportType;
	format?: ReportFormat;
	status?: ReportExportStatus;
	limit?: number;
	offset?: number;
}

export interface ReportFiltersPayload {
	reportType: ReportType;
	filters: ReportFilters;
}

export interface ReportExportPayload {
	reportType: ReportType;
	format: ReportFormat;
	filters: ReportFilters;
}

export interface AnnualReportExportPayload {
	year: number;
	format: ReportFormat;
	currency?: string;
}

export interface ReportApiError {
	fieldErrors: Record<string, string>;
	message?: string;
}

/** Estado local de los controles de filtro del catálogo. */
export interface ReportFilterState {
	accountId: string;
	categoryId: string;
	transactionType: string;
	currency: string;
	asOf: string;
	includeInactive: boolean;
	debtId: string;
	debtStatus: string;
	goalStatus: string;
	year: string;
}

export interface ReportExportFeedback {
	kind: "success" | "error";
	message: string;
}
