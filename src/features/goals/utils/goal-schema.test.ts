import * as v from "valibot";
import { describe, expect, test } from "vitest";

import {
	createGoalSchema,
	goalContributionSchema,
	goalSchema,
	goalWithdrawalSchema,
	updateGoalSchema,
} from "./goal-schema";
import type {
	GoalContributionFormValues,
	GoalWithdrawalFormValues,
	SavingsGoalFormValues,
} from "./types";

const VALID_GOAL: SavingsGoalFormValues = {
	name: "Viaje a Japón",
	description: "Ahorro para el viaje",
	targetAmount: "5.000.000",
	targetDate: "2027-07-01",
	priority: "HIGH",
	accountId: "acc_1",
};

const VALID_CONTRIBUTION: GoalContributionFormValues = {
	accountId: "acc_1",
	amount: "200.000",
	occurredAt: "2026-03-01",
	notes: "",
};

const VALID_WITHDRAWAL: GoalWithdrawalFormValues = {
	amount: "150.000",
	destinationAccountId: "",
	occurredAt: "2026-04-01",
	notes: "",
};

function issues(
	schema: v.GenericSchema,
	values: unknown,
): Record<string, string> {
	const result = v.safeParse(schema, values);

	if (result.success) {
		return {};
	}

	const messages: Record<string, string> = {};

	for (const issue of result.issues) {
		const path = v.getDotPath(issue);
		const field = path?.replace(/^\./, "").split(".")[0];
		if (field && !(field in messages)) {
			messages[field] = issue.message;
		}
	}

	return messages;
}

describe("createGoalSchema con datos válidos", () => {
	test("acepta una meta completa, recorta textos y admite miles", () => {
		expect(issues(createGoalSchema, VALID_GOAL)).toEqual({});

		const result = v.safeParse(createGoalSchema, {
			...VALID_GOAL,
			name: "  Viaje  ",
			description: "  Ahorro  ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.name).toBe("Viaje");
		expect(result.output.description).toBe("Ahorro");
		expect(result.output.targetAmount).toBe("5.000.000");
	});

	test("acepta descripción y fecha objetivo vacías o ausentes", () => {
		expect(
			issues(createGoalSchema, {
				...VALID_GOAL,
				description: "",
				targetDate: "",
			}),
		).toEqual({});
		expect(
			issues(createGoalSchema, {
				...VALID_GOAL,
				description: undefined,
				targetDate: undefined,
			}),
		).toEqual({});
	});
});

describe("createGoalSchema · validaciones", () => {
	test("exige nombre entre 2 y 80 caracteres", () => {
		expect(issues(createGoalSchema, { ...VALID_GOAL, name: "" })).toEqual({
			name: "Escribe el nombre de la meta.",
		});
		expect(issues(createGoalSchema, { ...VALID_GOAL, name: "A" })).toEqual({
			name: "El nombre de la meta debe tener al menos 2 caracteres.",
		});
		expect(
			issues(createGoalSchema, { ...VALID_GOAL, name: "x".repeat(81) }),
		).toEqual({
			name: "El nombre de la meta no puede superar los 80 caracteres.",
		});
	});

	test("exige monto objetivo entero positivo y admite separadores de miles", () => {
		const formatMessage =
			"Escribe el monto objetivo como un número entero, por ejemplo 5.000.000.";
		for (const targetAmount of ["", "abc", "10,50"]) {
			expect(issues(createGoalSchema, { ...VALID_GOAL, targetAmount })).toEqual(
				{ targetAmount: formatMessage },
			);
		}
		for (const targetAmount of ["0", "-100"]) {
			expect(issues(createGoalSchema, { ...VALID_GOAL, targetAmount })).toEqual(
				{
					targetAmount:
						"El monto objetivo debe ser un número entero mayor que cero.",
				},
			);
		}
		for (const targetAmount of ["1", "1.000", "5.000.000"]) {
			expect(issues(createGoalSchema, { ...VALID_GOAL, targetAmount })).toEqual(
				{},
			);
		}
	});

	test("valida la fecha objetivo opcional como AAAA-MM-DD", () => {
		for (const targetDate of ["01/07/2027", "2027-02-31"]) {
			expect(issues(createGoalSchema, { ...VALID_GOAL, targetDate })).toEqual({
				targetDate: "Escribe una fecha objetivo válida.",
			});
		}
	});

	test("rechaza prioridad inválida", () => {
		expect(
			issues(createGoalSchema, { ...VALID_GOAL, priority: "URGENT" }),
		).toEqual({ priority: "Selecciona una prioridad válida." });
	});

	test("exige cuenta asociada al crear", () => {
		expect(
			issues(createGoalSchema, { ...VALID_GOAL, accountId: "  " }),
		).toEqual({
			accountId: "Selecciona una cuenta asociada.",
		});
	});
});

describe("updateGoalSchema", () => {
	test("permite editar sin cuenta asociada y valida estado opcional", () => {
		expect(issues(updateGoalSchema, { ...VALID_GOAL, accountId: "" })).toEqual(
			{},
		);
		expect(
			issues(updateGoalSchema, { ...VALID_GOAL, status: "PAUSED" }),
		).toEqual({});
		expect(
			issues(updateGoalSchema, { ...VALID_GOAL, status: "DELETED" }),
		).toEqual({ status: "Selecciona un estado válido." });
	});

	test("goalSchema es el alias de creación", () => {
		expect(goalSchema).toBe(createGoalSchema);
	});
});

describe("goalContributionSchema", () => {
	test("acepta un aporte válido y recorta notas", () => {
		expect(issues(goalContributionSchema, VALID_CONTRIBUTION)).toEqual({});

		const result = v.safeParse(goalContributionSchema, {
			...VALID_CONTRIBUTION,
			notes: "  Aporte marzo  ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.notes).toBe("Aporte marzo");
	});

	test("exige cuenta origen, monto entero positivo y fecha válida", () => {
		expect(
			issues(goalContributionSchema, {
				...VALID_CONTRIBUTION,
				accountId: "  ",
			}),
		).toEqual({ accountId: "Selecciona una cuenta de origen." });

		const formatMessage =
			"Escribe el monto del aporte como un número entero, por ejemplo 200.000.";
		for (const amount of ["", "abc", "10,5"]) {
			expect(
				issues(goalContributionSchema, { ...VALID_CONTRIBUTION, amount }),
			).toEqual({ amount: formatMessage });
		}
		for (const amount of ["0", "-1"]) {
			expect(
				issues(goalContributionSchema, { ...VALID_CONTRIBUTION, amount }),
			).toEqual({
				amount: "El monto del aporte debe ser un número entero mayor que cero.",
			});
		}

		for (const occurredAt of ["", "01/03/2026", "2026-02-31"]) {
			expect(
				issues(goalContributionSchema, {
					...VALID_CONTRIBUTION,
					occurredAt,
				}),
			).toEqual({ occurredAt: "Escribe una fecha de aporte válida." });
		}
	});

	test("acepta transactionId e idempotencyKey opcionales", () => {
		expect(
			issues(goalContributionSchema, {
				...VALID_CONTRIBUTION,
				transactionId: "  tx_1  ",
				idempotencyKey: "  idem_1  ",
			}),
		).toEqual({});
	});
});

describe("goalWithdrawalSchema", () => {
	test("acepta un retiro válido con cuenta destino opcional", () => {
		expect(issues(goalWithdrawalSchema, VALID_WITHDRAWAL)).toEqual({});
		expect(
			issues(goalWithdrawalSchema, {
				...VALID_WITHDRAWAL,
				destinationAccountId: "acc_2",
				notes: "  Retiro parcial  ",
			}),
		).toEqual({});
	});

	test("valida monto entero positivo y fecha de retiro", () => {
		const formatMessage =
			"Escribe el monto del retiro como un número entero, por ejemplo 200.000.";
		for (const amount of ["", "abc", "10,5"]) {
			expect(
				issues(goalWithdrawalSchema, { ...VALID_WITHDRAWAL, amount }),
			).toEqual({ amount: formatMessage });
		}
		for (const amount of ["0", "-1"]) {
			expect(
				issues(goalWithdrawalSchema, { ...VALID_WITHDRAWAL, amount }),
			).toEqual({
				amount: "El monto del retiro debe ser un número entero mayor que cero.",
			});
		}
		for (const occurredAt of ["", "01/04/2026", "2026-02-31"]) {
			expect(
				issues(goalWithdrawalSchema, { ...VALID_WITHDRAWAL, occurredAt }),
			).toEqual({ occurredAt: "Escribe una fecha de retiro válida." });
		}
	});
});
