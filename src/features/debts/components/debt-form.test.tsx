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
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { DEBTS_ENDPOINT } from "../services/debt-service";
import { DEBT_FIXTURE } from "../utils/test-fixtures";
import type { CreateDebtPayload, UpdateDebtPayload } from "../utils/types";
import { DebtFormDialog } from "./debt-form";

function success<T>(data: T, message = "Ok", status = 200) {
	return HttpResponse.json({ status: "success", data, message }, { status });
}

async function selectOption(
	user: ReturnType<typeof userEvent.setup>,
	buttonName: RegExp,
	optionName: string,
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
	await fillField(user, "Nombre", "Crédito libre inversión");
	await fillField(user, "Acreedor", "Bancolombia");
	await selectOption(user, /Tipo/, "Préstamo personal");
	await fillField(user, "Moneda", "COP");
	await fillField(user, "Capital inicial", "5.000.000");
	await fillField(user, "Tasa anual (%)", "19,4");
	await selectOption(user, /Método de interés/, "Francés (cuota fija)");
	await fillField(user, "Cuota", "250.000");
	await selectOption(user, /Frecuencia/, "Mensual");
	await fillField(user, "Número de cuotas", "36");
	await fillField(user, "Fecha de inicio", "2026-01-01");
	await fillField(user, "Próximo pago", "2026-03-01");
	await fillField(user, "Notas", "Crédito de libre inversión");
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("DebtFormDialog (S5, S9, S11)", () => {
	test("el alta envía el cuerpo exacto del contrato, avisa éxito y cierra", async () => {
		const bodies: CreateDebtPayload[] = [];
		server.use(
			http.post(apiUrl(DEBTS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateDebtPayload);
				return success(DEBT_FIXTURE, "Deuda creada correctamente", 201);
			}),
		);
		const onOpenChange = vi.fn();
		const onSaved = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<DebtFormDialog open onOpenChange={onOpenChange} onSaved={onSaved} />,
		);

		expect(screen.getByRole("heading", { name: "Nueva deuda" })).toBeVisible();
		await fillValidCreateForm(user);
		await user.click(screen.getByRole("button", { name: "Crear deuda" }));

		await waitFor(() =>
			expect(bodies).toEqual([
				{
					name: "Crédito libre inversión",
					creditor: "Bancolombia",
					type: "PERSONAL_LOAN",
					currency: "COP",
					initialPrincipal: 5000000,
					annualRateBps: 1940,
					interestMethod: "FRENCH",
					installmentAmount: 250000,
					frequency: "MONTHLY",
					totalInstallments: 36,
					startDate: "2026-01-01T05:00:00.000Z",
					nextDueDate: "2026-03-01T05:00:00.000Z",
					notes: "Crédito de libre inversión",
				},
			]),
		);
		expect(await screen.findByText("Deuda creada correctamente")).toBeVisible();
		expect(onSaved).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("la edición solo muestra Nombre, Acreedor y Notas y envía los campos cambiados", async () => {
		const patches: UpdateDebtPayload[] = [];
		server.use(
			http.patch(
				apiUrl(`${DEBTS_ENDPOINT}/${DEBT_FIXTURE.id}`),
				async ({ request }) => {
					patches.push((await request.json()) as UpdateDebtPayload);
					return success({ ...DEBT_FIXTURE, name: "Crédito renovado" });
				},
			),
		);
		const onOpenChange = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(
			<DebtFormDialog open onOpenChange={onOpenChange} debt={DEBT_FIXTURE} />,
		);

		expect(screen.getByRole("heading", { name: "Editar deuda" })).toBeVisible();
		expect(screen.getByLabelText("Nombre")).toHaveValue(
			"Crédito libre inversión",
		);
		expect(screen.getByLabelText("Acreedor")).toHaveValue("Bancolombia");
		expect(screen.queryByLabelText("Capital inicial")).toBeNull();
		expect(screen.queryByLabelText("Tasa anual (%)")).toBeNull();

		await fillField(user, "Nombre", "Crédito renovado");
		await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

		await waitFor(() =>
			expect(patches).toEqual([{ name: "Crédito renovado" }]),
		);
		expect(
			await screen.findByText("Cambios guardados correctamente"),
		).toBeVisible();
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("mapea DEBT_INVALID_CONFIG al crear sin cerrar el formulario", async () => {
		const bodies: CreateDebtPayload[] = [];
		server.use(
			http.post(apiUrl(DEBTS_ENDPOINT), async ({ request }) => {
				bodies.push((await request.json()) as CreateDebtPayload);
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "DEBT_INVALID_CONFIG", fields: null },
					},
					{ status: 400 },
				);
			}),
		);
		const onOpenChange = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(<DebtFormDialog open onOpenChange={onOpenChange} />);

		await fillValidCreateForm(user);
		await user.click(screen.getByRole("button", { name: "Crear deuda" }));

		expect(
			await screen.findByText("La configuración de la deuda no es válida."),
		).toBeVisible();
		expect(screen.getByRole("heading", { name: "Nueva deuda" })).toBeVisible();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		expect(bodies).toHaveLength(1);
	});

	test("con método sin interés exige tasa 0 antes de llamar a la API", async () => {
		let calls = 0;
		server.use(
			http.post(apiUrl(DEBTS_ENDPOINT), () => {
				calls += 1;
				return success(DEBT_FIXTURE, "Deuda creada correctamente", 201);
			}),
		);
		const user = userEvent.setup();

		renderWithProviders(<DebtFormDialog open onOpenChange={() => undefined} />);

		await fillValidCreateForm(user);
		await selectOption(user, /Método de interés/, "Sin interés");
		await fillField(user, "Tasa anual (%)", "10");
		await user.click(screen.getByRole("button", { name: "Crear deuda" }));

		expect(
			await screen.findByText(
				"Con el método sin interés la tasa anual debe ser 0.",
			),
		).toBeVisible();
		expect(calls).toBe(0);
	});

	test("KAN-297: el cuerpo del diálogo se desplaza y el pie queda fijo", async () => {
		renderWithProviders(<DebtFormDialog open onOpenChange={() => undefined} />);

		const dialog = await screen.findByRole("dialog");
		const form = dialog.querySelector("form");
		const body = dialog.querySelector('[data-slot="modal-body"]');

		expect(form).toHaveClass(
			"max-h-[calc(100dvh-2rem)]",
			"min-h-0",
			"flex-1",
			"flex-col",
		);
		expect(body).toHaveClass("overflow-y-auto", "min-h-0", "flex-1");
		expect(dialog.querySelector('[data-slot="modal-footer"]')).not.toBeNull();
	});
});
