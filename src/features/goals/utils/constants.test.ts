import { describe, expect, test } from "vitest";

import {
	DEFAULT_GOAL_CONTRIBUTION_FORM_VALUES,
	DEFAULT_GOAL_FORM_VALUES,
	DEFAULT_GOAL_WITHDRAWAL_FORM_VALUES,
	FIELD_ALIASES,
	GOAL_CONTRIBUTION_KIND_LABELS,
	GOAL_CONTRIBUTION_KIND_OPTIONS,
	GOAL_PRIORITY_LABELS,
	GOAL_PRIORITY_OPTIONS,
	GOAL_STATUS_LABELS,
	GOAL_STATUS_OPTIONS,
} from "./constants";

describe("constants de metas de ahorro", () => {
	test("etiqueta prioridades, estados y tipos de aporte en español", () => {
		expect(GOAL_PRIORITY_LABELS).toEqual({
			LOW: "Baja",
			MEDIUM: "Media",
			HIGH: "Alta",
		});
		expect(GOAL_PRIORITY_OPTIONS).toEqual([
			{ id: "LOW", label: "Baja" },
			{ id: "MEDIUM", label: "Media" },
			{ id: "HIGH", label: "Alta" },
		]);
		expect(GOAL_STATUS_LABELS).toEqual({
			ACTIVE: "Activa",
			COMPLETED: "Cumplida",
			PAUSED: "Pausada",
			CANCELLED: "Cancelada",
		});
		expect(GOAL_STATUS_OPTIONS).toEqual([
			{ id: "ACTIVE", label: "Activa" },
			{ id: "COMPLETED", label: "Cumplida" },
			{ id: "PAUSED", label: "Pausada" },
			{ id: "CANCELLED", label: "Cancelada" },
		]);
		expect(GOAL_CONTRIBUTION_KIND_LABELS).toEqual({
			CONTRIBUTION: "Aporte",
			WITHDRAWAL: "Retiro",
		});
		expect(GOAL_CONTRIBUTION_KIND_OPTIONS).toEqual([
			{ id: "CONTRIBUTION", label: "Aporte" },
			{ id: "WITHDRAWAL", label: "Retiro" },
		]);
	});

	test("normaliza los alias de campos del backend", () => {
		expect(FIELD_ALIASES.targetamount).toBe("targetAmount");
		expect(FIELD_ALIASES.target_amount).toBeUndefined();
		expect(FIELD_ALIASES.targetdate).toBe("targetDate");
		expect(FIELD_ALIASES.priority).toBe("priority");
		expect(FIELD_ALIASES.accountid).toBe("accountId");
		expect(FIELD_ALIASES.sourceaccountid).toBe("accountId");
		expect(FIELD_ALIASES.destinationaccountid).toBe("destinationAccountId");
		expect(FIELD_ALIASES.transactionid).toBe("transactionId");
		expect(FIELD_ALIASES.occurredat).toBe("occurredAt");
		expect(FIELD_ALIASES.idempotencykey).toBe("idempotencyKey");
	});

	test("ofrece valores por defecto de los formularios", () => {
		expect(DEFAULT_GOAL_FORM_VALUES).toEqual({
			name: "",
			description: "",
			targetAmount: "",
			targetDate: "",
			priority: "MEDIUM",
			accountId: "",
		});
		expect(DEFAULT_GOAL_CONTRIBUTION_FORM_VALUES).toEqual({
			accountId: "",
			amount: "",
			occurredAt: "",
			notes: "",
		});
		expect(DEFAULT_GOAL_WITHDRAWAL_FORM_VALUES).toEqual({
			amount: "",
			destinationAccountId: "",
			occurredAt: "",
			notes: "",
		});
	});
});
