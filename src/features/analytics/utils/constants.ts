import type {
	ComparisonMode,
	DeltaDirection,
	NetWorthGranularity,
	NotificationSeverity,
	NotificationType,
	TrendDirection,
} from "./types";

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
	INCOME: "Ingreso",
	EXPENSE: "Gasto",
	TRANSFER: "Transferencia",
	ADJUSTMENT: "Ajuste",
	CREDIT_CARD_PURCHASE: "Compra con tarjeta",
	CREDIT_CARD_PAYMENT: "Pago de tarjeta",
	DEBT_PAYMENT: "Pago de deuda",
	GOAL_ALLOCATION: "Aporte a meta",
	REVERSAL: "Reversión",
};

export const NOTIFICATION_SEVERITY_LABELS: Record<
	NotificationSeverity,
	string
> = {
	INFO: "Informativa",
	WARNING: "Advertencia",
	CRITICAL: "Crítica",
};

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
	BUDGET_THRESHOLD: "Presupuesto",
	UPCOMING_INSTALLMENT: "Próxima cuota",
	OVERDUE_DEBT: "Deuda vencida",
	UNUSUAL_SPENDING: "Gasto inusual",
	PENDING_SYNC: "Pendiente de sincronizar",
};

export const COMPARISON_MODE_LABELS: Record<ComparisonMode, string> = {
	PREVIOUS_PERIOD: "Periodo anterior",
	MONTH_OVER_MONTH: "Mes contra mes",
	YEAR_OVER_YEAR: "Año contra año",
};

export const COMPARISON_MODE_OPTIONS = (
	Object.entries(COMPARISON_MODE_LABELS) as Array<[ComparisonMode, string]>
).map(([id, label]) => ({ id, label }));

export const GRANULARITY_LABELS: Record<NetWorthGranularity, string> = {
	AUTO: "Automática",
	DAY: "Diaria",
	WEEK: "Semanal",
	MONTH: "Mensual",
};

export const GRANULARITY_OPTIONS = (
	Object.entries(GRANULARITY_LABELS) as Array<[NetWorthGranularity, string]>
).map(([id, label]) => ({ id, label }));

export const DELTA_DIRECTION_LABELS: Record<DeltaDirection, string> = {
	UP: "Sube",
	DOWN: "Baja",
	FLAT: "Sin cambio",
};

export const TREND_DIRECTION_LABELS: Record<TrendDirection, string> = {
	INCREASING: "Aumenta",
	DECREASING: "Disminuye",
	STABLE: "Estable",
	NEW: "Nuevo",
};

export const DEFAULT_ANOMALY_CONFIG = {
	stdDevMultiplier: 2,
	minSampleSize: 3,
	minRatioToMean: 1.5,
	baselineDays: 90,
} as const;

export const MONTH_SHORT_LABELS = [
	"ene",
	"feb",
	"mar",
	"abr",
	"may",
	"jun",
	"jul",
	"ago",
	"sep",
	"oct",
	"nov",
	"dic",
] as const;
