import type {
	GoalContributionFormValues,
	GoalContributionKind,
	GoalPriority,
	GoalStatus,
	GoalWithdrawalFormValues,
	SavingsGoalFormValues,
} from "./types";

export const GOAL_PRIORITIES = [
	"LOW",
	"MEDIUM",
	"HIGH",
] as const satisfies readonly GoalPriority[];

export const GOAL_STATUSES = [
	"ACTIVE",
	"COMPLETED",
	"PAUSED",
	"CANCELLED",
] as const satisfies readonly GoalStatus[];

export const GOAL_CONTRIBUTION_KINDS = [
	"CONTRIBUTION",
	"WITHDRAWAL",
] as const satisfies readonly GoalContributionKind[];

export const GOAL_PRIORITY_LABELS: Record<GoalPriority, string> = {
	LOW: "Baja",
	MEDIUM: "Media",
	HIGH: "Alta",
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
	ACTIVE: "Activa",
	COMPLETED: "Cumplida",
	PAUSED: "Pausada",
	CANCELLED: "Cancelada",
};

export const GOAL_CONTRIBUTION_KIND_LABELS: Record<
	GoalContributionKind,
	string
> = {
	CONTRIBUTION: "Aporte",
	WITHDRAWAL: "Retiro",
};

/** Opciones con la forma `{ id, label }` que consumen `Select` y `ComboBox`. */
export const GOAL_PRIORITY_OPTIONS: ReadonlyArray<{
	id: GoalPriority;
	label: string;
}> = GOAL_PRIORITIES.map((id) => ({
	id,
	label: GOAL_PRIORITY_LABELS[id],
}));

export const GOAL_STATUS_OPTIONS: ReadonlyArray<{
	id: GoalStatus;
	label: string;
}> = GOAL_STATUSES.map((id) => ({
	id,
	label: GOAL_STATUS_LABELS[id],
}));

export const GOAL_CONTRIBUTION_KIND_OPTIONS: ReadonlyArray<{
	id: GoalContributionKind;
	label: string;
}> = GOAL_CONTRIBUTION_KINDS.map((id) => ({
	id,
	label: GOAL_CONTRIBUTION_KIND_LABELS[id],
}));

/**
 * Alias con los que el backend puede nombrar cada campo. Las claves están
 * normalizadas (minúsculas y solo letras o números) para aceptar también
 * `target_amount`, `target_date` o `source_account_id`. Los campos de cuenta
 * de origen se resuelven al `accountId` que usan los formularios de aportes.
 */
export const FIELD_ALIASES: Record<string, string> = {
	name: "name",
	goalname: "name",
	nombre: "name",
	description: "description",
	descripcion: "description",
	targetamount: "targetAmount",
	montoobjetivo: "targetAmount",
	objetivo: "targetAmount",
	target: "targetAmount",
	targetdate: "targetDate",
	fechaobjetivo: "targetDate",
	fechameta: "targetDate",
	priority: "priority",
	prioridad: "priority",
	status: "status",
	estado: "status",
	accountid: "accountId",
	account: "accountId",
	cuenta: "accountId",
	cuentaasociada: "accountId",
	sourceaccountid: "accountId",
	sourceaccount: "accountId",
	cuentaorigen: "accountId",
	originaccountid: "accountId",
	destinationaccountid: "destinationAccountId",
	destinationaccount: "destinationAccountId",
	cuentadestino: "destinationAccountId",
	transactionid: "transactionId",
	transaction: "transactionId",
	movimiento: "transactionId",
	amount: "amount",
	monto: "amount",
	montoaporte: "amount",
	occurredat: "occurredAt",
	occurred: "occurredAt",
	date: "occurredAt",
	fecha: "occurredAt",
	notes: "notes",
	note: "notes",
	notas: "notes",
	idempotencykey: "idempotencyKey",
	goalid: "goalId",
	accumulatedamount: "accumulatedAmount",
	accumulation: "accumulatedAmount",
	kind: "kind",
	tipo: "kind",
};

export const DEFAULT_GOAL_FORM_VALUES: SavingsGoalFormValues = {
	name: "",
	description: "",
	targetAmount: "",
	targetDate: "",
	priority: "MEDIUM",
	accountId: "",
};

export const DEFAULT_GOAL_CONTRIBUTION_FORM_VALUES: GoalContributionFormValues =
	{
		accountId: "",
		amount: "",
		occurredAt: "",
		notes: "",
	};

export const DEFAULT_GOAL_WITHDRAWAL_FORM_VALUES: GoalWithdrawalFormValues = {
	amount: "",
	destinationAccountId: "",
	occurredAt: "",
	notes: "",
};
