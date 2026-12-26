import type { SelectOption } from "@/src/components/ui";

import type { ReportFilterState, ReportFormat } from "./types";

export const ALL_FILTER_VALUE = "ALL";

export const REPORT_FORMAT_LABELS: Record<ReportFormat, string> = {
	XLSX: "XLSX",
	PDF: "PDF",
};

export const REPORT_FORMAT_OPTIONS: readonly SelectOption[] = [
	{ id: "XLSX", label: "XLSX" },
	{ id: "PDF", label: "PDF" },
];

export const REPORT_CURRENCIES = ["COP", "USD", "EUR"] as const;

export const REPORT_CURRENCY_OPTIONS: readonly SelectOption[] = [
	{ id: ALL_FILTER_VALUE, label: "Todas las monedas" },
	{ id: "COP", label: "COP" },
	{ id: "USD", label: "USD" },
	{ id: "EUR", label: "EUR" },
];

export const REPORT_DEBT_STATUSES = [
	"ACTIVE",
	"PAID_OFF",
	"CANCELLED",
] as const;

export const REPORT_DEBT_STATUS_LABELS: Record<string, string> = {
	ACTIVE: "Activa",
	PAID_OFF: "Pagada",
	CANCELLED: "Cancelada",
};

export const REPORT_DEBT_STATUS_OPTIONS: readonly SelectOption[] = [
	{ id: ALL_FILTER_VALUE, label: "Todos los estados" },
	...REPORT_DEBT_STATUSES.map((id) => ({
		id,
		label: REPORT_DEBT_STATUS_LABELS[id],
	})),
];

export const REPORT_GOAL_STATUSES = [
	"ACTIVE",
	"COMPLETED",
	"PAUSED",
	"CANCELLED",
] as const;

export const REPORT_GOAL_STATUS_LABELS: Record<string, string> = {
	ACTIVE: "Activa",
	COMPLETED: "Cumplida",
	PAUSED: "Pausada",
	CANCELLED: "Cancelada",
};

export const REPORT_GOAL_STATUS_OPTIONS: readonly SelectOption[] = [
	{ id: ALL_FILTER_VALUE, label: "Todos los estados" },
	...REPORT_GOAL_STATUSES.map((id) => ({
		id,
		label: REPORT_GOAL_STATUS_LABELS[id],
	})),
];

export const REPORT_YEAR_MIN = 1970;
export const REPORT_YEAR_MAX = 2200;

export const DEFAULT_REPORT_FILTER_STATE: ReportFilterState = {
	accountId: "",
	categoryId: "",
	transactionType: "",
	currency: "",
	asOf: "",
	includeInactive: false,
	debtId: "",
	debtStatus: "",
	goalStatus: "",
	year: String(new Date().getFullYear()),
};

export const REPORT_METRIC_LABELS: Record<string, string> = {
	income: "Ingresos",
	expenses: "Gastos",
	netFlow: "Flujo neto",
	totalAmount: "Total",
	netWorth: "Patrimonio neto",
	totalAssets: "Activos",
	totalLiabilities: "Pasivos",
	availableBalance: "Saldo disponible",
	totalDebt: "Deuda total",
	creditCardDebt: "Deuda de tarjeta",
	activeDebtPrincipal: "Capital de deuda activo",
	accumulatedSavings: "Ahorro acumulado",
	netWorthStart: "Patrimonio inicial",
	netWorthEnd: "Patrimonio final",
	netWorthDelta: "Variación patrimonio",
	debtPayments: "Pagos de deuda",
	savingsNet: "Ahorro neto",
};
