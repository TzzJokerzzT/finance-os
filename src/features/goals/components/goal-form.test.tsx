// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";

import { toastQueue } from "@/src/components/ui/toast";
import { ACCOUNTS_ENDPOINT } from "@/src/features/accounts/services/account-service";
import type { Account } from "@/src/features/accounts/utils/types";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { GOALS_ENDPOINT } from "../services/goal-service";
import { GOAL_FIXTURE } from "../utils/test-fixtures";
import type {
	CreateSavingsGoalPayload,
	UpdateSavingsGoalPayload,
} from "../utils/types";
import { GoalFormDialog } from "./goal-form";

const ACCOUNT_SAVINGS: Account = {
	id: "acc_1",
	workspaceId: "ws_1",
	ledgerAccountId: "led_1",
	name: "Ahorros",
	institution: "Banco",
	type: "SAVINGS",
	nature: "ASSET",
	currency: "COP",
	initialBalance: 8000000,
	currentBalance: 8940000,
	openedAt: "2024-01-15T00:00:00.000Z",
	isActive: true,
	creditLimit: null,
	availableCredit: null,
	billingDay: null,
	paymentDueDay: null,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

const ACCOUNT_INACTIVE: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_old",
	ledgerAccountId: "led_old",
	name: "Cuenta vieja",
	isActive: false,
};

const ACCOUNT_LIABILITY: Account = {
	...ACCOUNT_SAVINGS,
	id: "acc_liab",
	ledgerAccountId: "led_liab",
	name: "Tarjeta de crédito",
	type: "CREDIT_CARD",
	nature: "LIABILITY",
};

const ACCOUNTS = [ACCOUNT_SAVINGS, ACCOUNT_INACTIVE, ACCOUNT_LIABILITY];

function accountsResponse() {
	return HttpResponse.json({
		status: "success",
		data: {
			items: ACCOUNTS,
			pagination: { total: ACCOUNTS.length, limit: 100, offset: 0 },
		},
		message: "Cuentas obtenidas correctamente",
	});
}

function success<T>(data: T, message = "Ok", status = 200) {
	return HttpResponse.json({ status: "success", data, message }, { status });
}

async function selectOption(
	user: ReturnType<typeof userEvent.setup>,
	buttonName: RegExp,
	optionName: string | RegExp,
): Promise<void> {
	await user.click(screen.getByRole("button", { name: buttonName }));
	await user.click(await screen.findByRole("option", { name: optionName }));
}

async function fillField(
	user: ReturnType<typeof userEvent.setup>,
	label: string,
	value: string,
): Promise<void> {
	const field = screen.getByLabelText(label);
	await user.clear(field);
	if (value) {
		await user.type(field, value);
	}
}

async function fillValidCreateForm(
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
	await fillField(user, "Nombre de la meta", "Viaje a Japón");
	await fillField(user, "Monto objetivo (COP)", "5.000.000");
	await fillField(user, "Fecha objetivo", "2027-07-01");
	await selectOption(user, /Cuenta asociada/, /Banco · Ahorros/);
	await selectOption(user, /Prioridad/, "Alta");
	await fillField(user, "Descripción", "Ahorro para el viaje");
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	server.use(http.get(apiUrl(ACCOUNTS_ENDPOINT), () => accountsResponse()));
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("GoalFormDialog (S3, S5, S7)", () => {
	test("el alta envía el cuerpo exacto del contrato, avisa éxito y cierra", async () => {
		const bodies: CreateSavingsGoalPayload[] = [];
		server.use(
			http.post(apiUrl(GOALS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateSavingsGoalPayload);
				return success(GOAL_FIXTURE, "Meta creada correctamente", 201);
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<GoalFormDialog open onOpenChange={onOpenChange} onSaved={onSaved} />,
		);

		expect(screen.getByRole("heading", { name: "Nueva meta" })).toBeVisible();
		expect(
			screen.getByText(
				"El aporte sugerido se calcula con el restante y los meses que faltan para la fecha objetivo y puedes ajustarlo después.",
			),
		).toBeVisible();

		await fillValidCreateForm(user);
		await user.click(screen.getByRole("button", { name: "Crear meta" }));

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					accountId: "acc_1",
					name: "Viaje a Japón",
					description: "Ahorro para el viaje",
					targetAmount: 5000000,
					targetDate: "2027-07-01T00:00:00.000Z",
					priority: "HIGH",
				},
			]),
		);
		expect(await screen.findByText("Meta creada correctamente")).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("la edición bloquea la cuenta y envía solo los campos cambiados incluyendo el estado", async () => {
		const patches: Array<{
			id: string;
			payload: UpdateSavingsGoalPayload;
		}> = [];
		server.use(
			http.patch(
				apiUrl(`${GOALS_ENDPOINT}/${GOAL_FIXTURE.id}`),
				async ({ request }) => {
					patches.push({
						id: GOAL_FIXTURE.id,
						payload: (await request.json()) as UpdateSavingsGoalPayload,
					});
					return success({
						...GOAL_FIXTURE,
						name: "Viaje a Europa",
						status: "PAUSED",
					});
				},
			),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<GoalFormDialog
				open
				onOpenChange={onOpenChange}
				goal={GOAL_FIXTURE}
				onSaved={onSaved}
			/>,
		);

		expect(screen.getByRole("heading", { name: "Editar meta" })).toBeVisible();
		expect(screen.getByLabelText("Nombre de la meta")).toHaveValue(
			"Viaje a Japón",
		);
		expect(
			screen.getByText(
				"La cuenta asociada no se puede cambiar al editar la meta.",
			),
		).toBeVisible();

		await fillField(user, "Nombre de la meta", "Viaje a Europa");
		await selectOption(user, /Estado/, "Pausada");
		await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

		await waitFor(() =>
			expect(patches).toEqual([
				{
					id: GOAL_FIXTURE.id,
					payload: {
						name: "Viaje a Europa",
						status: "PAUSED",
					},
				},
			]),
		);
		expect(
			await screen.findByText("Meta actualizada correctamente"),
		).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("mapea SAVINGS_GOAL_INVALID_CONFIG al crear sin cerrar el formulario", async () => {
		const bodies: CreateSavingsGoalPayload[] = [];
		server.use(
			http.post(apiUrl(GOALS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateSavingsGoalPayload);
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "SAVINGS_GOAL_INVALID_CONFIG", fields: null },
					},
					{ status: 400 },
				);
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<GoalFormDialog open onOpenChange={onOpenChange} onSaved={onSaved} />,
		);

		await fillValidCreateForm(user);
		await user.click(screen.getByRole("button", { name: "Crear meta" }));

		expect(
			await screen.findByText(
				"La configuración de la meta de ahorro no es válida.",
			),
		).toBeVisible();
		expect(screen.getByRole("heading", { name: "Nueva meta" })).toBeVisible();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		expect(onSaved).not.toHaveBeenCalled();
		expect(bodies).toHaveLength(1);
	});
});
