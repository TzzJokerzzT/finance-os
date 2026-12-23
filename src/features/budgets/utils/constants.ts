import type {
	BudgetFormValues,
	BudgetHealthStatus,
	BudgetPeriodType,
	BudgetStatus,
	NotificationSeverity,
	NotificationType,
} from "./types";

export const BUDGET_PERIOD_TYPES = [
	"MONTHLY",
	"CUSTOM",
] as const satisfies readonly BudgetPeriodType[];

export const BUDGET_STATUSES = [
	"ACTIVE",
	"ARCHIVED",
] as const satisfies readonly BudgetStatus[];

export const BUDGET_HEALTH_STATUSES = [
	"ON_TRACK",
	"WARNING",
	"EXCEEDED",
] as const satisfies readonly BudgetHealthStatus[];

export const NOTIFICATION_SEVERITIES = [
	"INFO",
	"WARNING",
	"CRITICAL",
] as const satisfies readonly NotificationSeverity[];

export const NOTIFICATION_TYPES = [
	"BUDGET_THRESHOLD",
	"UPCOMING_INSTALLMENT",
	"OVERDUE_DEBT",
	"UNUSUAL_SPENDING",
	"PENDING_SYNC",
] as const satisfies readonly NotificationType[];

/** Monto mínimo en unidades menores: copy "mínimo $10.000" (S9). */
export const BUDGET_MINIMUM_AMOUNT = 10000;

/** Umbrales por defecto que aplica el backend si no se envían (S10). */
export const DEFAULT_ALERT_THRESHOLDS = [70, 90, 100] as const;

export const BUDGET_PERIOD_TYPE_LABELS: Record<BudgetPeriodType, string> = {
	MONTHLY: "Mensual",
	CUSTOM: "Rango de fechas",
};

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
	ACTIVE: "Activo",
	ARCHIVED: "Archivado",
};

/** Estados de fila del diseño (S9): en curso, alerta y excedido. */
export const BUDGET_HEALTH_STATUS_LABELS: Record<BudgetHealthStatus, string> = {
	ON_TRACK: "En curso",
	WARNING: "Alerta",
	EXCEEDED: "Excedido",
};

export const NOTIFICATION_SEVERITY_LABELS: Record<
	NotificationSeverity,
	string
> = {
	INFO: "Información",
	WARNING: "Advertencia",
	CRITICAL: "Crítico",
};

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
	BUDGET_THRESHOLD: "Umbral de presupuesto",
	UPCOMING_INSTALLMENT: "Cuota próxima",
	OVERDUE_DEBT: "Deuda vencida",
	UNUSUAL_SPENDING: "Gasto inusual",
	PENDING_SYNC: "Sincronización pendiente",
};

/** Opciones con la forma `{ id, label }` que consumen `Select` y `ComboBox`. */
export const BUDGET_PERIOD_TYPE_OPTIONS: ReadonlyArray<{
	id: BudgetPeriodType;
	label: string;
}> = BUDGET_PERIOD_TYPES.map((id) => ({
	id,
	label: BUDGET_PERIOD_TYPE_LABELS[id],
}));

export const BUDGET_STATUS_OPTIONS: ReadonlyArray<{
	id: BudgetStatus;
	label: string;
}> = BUDGET_STATUSES.map((id) => ({
	id,
	label: BUDGET_STATUS_LABELS[id],
}));

export const BUDGET_HEALTH_STATUS_OPTIONS: ReadonlyArray<{
	id: BudgetHealthStatus;
	label: string;
}> = BUDGET_HEALTH_STATUSES.map((id) => ({
	id,
	label: BUDGET_HEALTH_STATUS_LABELS[id],
}));

export const NOTIFICATION_SEVERITY_OPTIONS: ReadonlyArray<{
	id: NotificationSeverity;
	label: string;
}> = NOTIFICATION_SEVERITIES.map((id) => ({
	id,
	label: NOTIFICATION_SEVERITY_LABELS[id],
}));

export const NOTIFICATION_TYPE_OPTIONS: ReadonlyArray<{
	id: NotificationType;
	label: string;
}> = NOTIFICATION_TYPES.map((id) => ({
	id,
	label: NOTIFICATION_TYPE_LABELS[id],
}));

/**
 * Alias con los que el backend puede nombrar cada campo. Las claves están
 * normalizadas (minúsculas y solo letras o números) para aceptar también
 * `limit_amount`, `alert_thresholds` o `category_id`.
 */
export const FIELD_ALIASES: Record<string, string> = {
	categoryid: "categoryId",
	category: "categoryId",
	name: "name",
	periodtype: "periodType",
	period: "periodType",
	startdate: "startDate",
	start: "startDate",
	enddate: "endDate",
	end: "endDate",
	limitamount: "limitAmount",
	limit: "limitAmount",
	amount: "limitAmount",
	currency: "currency",
	rolloverenabled: "rolloverEnabled",
	rollover: "rolloverEnabled",
	allownegativerollover: "allowNegativeRollover",
	alertthresholds: "alertThresholds",
	thresholds: "alertThresholds",
	status: "status",
	type: "type",
	severity: "severity",
	from: "from",
	to: "to",
};

export const DEFAULT_BUDGET_FORM_VALUES: BudgetFormValues = {
	categoryId: "",
	name: "",
	periodType: "MONTHLY",
	startDate: "",
	endDate: "",
	limitAmount: "",
	rolloverEnabled: false,
	allowNegativeRollover: false,
	alertThresholds: [...DEFAULT_ALERT_THRESHOLDS],
};
