// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor, within } from "@testing-library/react";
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
import { DEBT_FIXTURE, SIMULATION_FIXTURE } from "../utils/test-fixtures";
import type { SimulateExtraPaymentsPayload } from "../utils/types";
import { DebtSimulator } from "./debt-simulator";

const WARNING =
	"Es una simulación: no modifica tu plan de pagos, tus saldos ni tus movimientos.";
const SIMULATE_URL = apiUrl(`${DEBTS_ENDPOINT}/debt_1/simulate`);

const SIMULATION = {
	...SIMULATION_FIXTURE,
	simulated: {
		...SIMULATION_FIXTURE.simulated,
		totalInterest: 1000000,
		installments: Array.from({ length: 30 }, (_, index) => ({
			installmentNumber: index + 3,
			dueDate: "2026-03-01T00:00:00.000Z",
			openingBalance: 4500000 - index * 100000,
			principalAmount: 200000,
			interestAmount: 50000,
			extraPrincipalAmount: 0,
			totalPayment: 250000,
			closingBalance: 4300000 - index * 100000,
		})),
	},
};

const MONTHLY_EXTRA_BODY: SimulateExtraPaymentsPayload = {
	strategy: "REDUCE_TERM",
	oneTimeExtraAmount: 0,
	recurringExtraAmount: 150000,
	applyAtInstallment: 1,
};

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

async function typeMonthlyExtra(
	user: ReturnType<typeof userEvent.setup>,
	value: string,
): Promise<void> {
	const field = screen.getByLabelText("Abono extra por mes");
	await user.clear(field);
	await user.type(field, value);
}

describe("DebtSimulator (S4, S8, S9)", () => {
	test("muestra el título, la advertencia de simulación y los campos", () => {
		renderWithProviders(<DebtSimulator debt={DEBT_FIXTURE} />);

		expect(
			screen.getByRole("heading", { name: "Simulador de abono extra" }),
		).toBeVisible();
		expect(screen.getByText(WARNING)).toBeVisible();
		expect(screen.getByLabelText("Abono extra por mes")).toHaveValue("0");
		expect(screen.getByLabelText("Abono extra único")).toHaveValue("0");
		expect(screen.getByRole("button", { name: "Simular abono" })).toBeVisible();
		expect(screen.getByRole("button", { name: "Quitar abono" })).toBeVisible();
	});

	test("no llama a la API cuando ambos abonos extra son cero", async () => {
		let calls = 0;
		server.use(
			http.post(SIMULATE_URL, () => {
				calls += 1;
				return HttpResponse.json({
					status: "success",
					data: SIMULATION,
					message: "Ok",
				});
			}),
		);

		const user = userEvent.setup();
		renderWithProviders(<DebtSimulator debt={DEBT_FIXTURE} />);

		await user.click(screen.getByRole("button", { name: "Simular abono" }));

		expect(
			await screen.findByText(
				"Debes indicar al menos un abono extra mayor que cero.",
			),
		).toBeVisible();
		expect(calls).toBe(0);
	});

	test("simula un abono mensual, envía el cuerpo exacto y compara resultados sin invalidar la caché", async () => {
		const bodies: SimulateExtraPaymentsPayload[] = [];
		server.use(
			http.post(SIMULATE_URL, async ({ request }) => {
				bodies.push((await request.json()) as SimulateExtraPaymentsPayload);
				return HttpResponse.json({
					status: "success",
					data: SIMULATION,
					message: "Simulación calculada correctamente",
				});
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderWithProviders(
			<DebtSimulator debt={DEBT_FIXTURE} />,
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		await typeMonthlyExtra(user, "150.000");
		await user.click(screen.getByRole("button", { name: "Simular abono" }));

		await waitFor(() => expect(bodies).toEqual([MONTHLY_EXTRA_BODY]));

		const heading = await screen.findByRole("heading", {
			name: "Resultado de la simulación",
		});
		const result = heading.closest("section");
		expect(result).not.toBeNull();

		const region = within(result as HTMLElement);
		expect(region.getByText("Ahorro en intereses")).toBeVisible();
		expect(region.getByText("$200.000")).toBeVisible();
		expect(region.getByText("Nueva última cuota")).toBeVisible();
		expect(region.getByText("diciembre de 2028")).toBeVisible();
		expect(region.getByText("Cuotas menos")).toBeVisible();
		expect(region.getByText("4")).toBeVisible();
		expect(region.getByText("Días menos")).toBeVisible();
		expect(region.getByText("120")).toBeVisible();
		expect(region.getByText("Interés total del plan")).toBeVisible();
		expect(region.getByText("Plan base: $1.200.000")).toBeVisible();
		expect(region.getByText("Con abonos extra: $1.000.000")).toBeVisible();
		expect(region.getByText("Cuotas del plan")).toBeVisible();
		expect(region.getByText("Plan base: 34 cuotas")).toBeVisible();
		expect(region.getByText("Con abonos extra: 30 cuotas")).toBeVisible();
		expect(invalidateSpy).not.toHaveBeenCalled();
	});

	test("Quitar abono limpia el formulario y el resultado", async () => {
		server.use(
			http.post(SIMULATE_URL, () =>
				HttpResponse.json({
					status: "success",
					data: SIMULATION,
					message: "Simulación calculada correctamente",
				}),
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<DebtSimulator debt={DEBT_FIXTURE} />);

		await typeMonthlyExtra(user, "150.000");
		await user.click(screen.getByRole("button", { name: "Simular abono" }));
		expect(
			await screen.findByRole("heading", {
				name: "Resultado de la simulación",
			}),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Quitar abono" }));

		expect(
			screen.queryByRole("heading", { name: "Resultado de la simulación" }),
		).not.toBeInTheDocument();
		expect(screen.getByLabelText("Abono extra por mes")).toHaveValue("0");
		expect(screen.getByLabelText("Abono extra único")).toHaveValue("0");
	});

	test("mapea el error general de la API en un aviso en español", async () => {
		server.use(
			http.post(SIMULATE_URL, () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "DEBT_INVALID_CONFIG", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<DebtSimulator debt={DEBT_FIXTURE} />);

		await typeMonthlyExtra(user, "150.000");
		await user.click(screen.getByRole("button", { name: "Simular abono" }));

		expect(
			await screen.findByText("La configuración de la deuda no es válida."),
		).toBeVisible();
		expect(
			screen.queryByRole("heading", { name: "Resultado de la simulación" }),
		).not.toBeInTheDocument();
	});

	test("pinta en su campo el error de validación del backend", async () => {
		server.use(
			http.post(SIMULATE_URL, () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: {
							code: "VALIDATION_ERROR",
							fields: {
								recurringExtraAmount: "El abono mensual no es válido.",
							},
						},
					},
					{ status: 400 },
				),
			),
		);

		const user = userEvent.setup();
		renderWithProviders(<DebtSimulator debt={DEBT_FIXTURE} />);

		await typeMonthlyExtra(user, "150.000");
		await user.click(screen.getByRole("button", { name: "Simular abono" }));

		expect(
			await screen.findByText("El abono mensual no es válido."),
		).toBeVisible();
	});

	test("con una deuda no activa avisa y deshabilita la simulación", () => {
		renderWithProviders(
			<DebtSimulator debt={{ ...DEBT_FIXTURE, status: "PAID_OFF" }} />,
		);

		expect(
			screen.getByText(
				"La simulación solo está disponible para deudas activas.",
			),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Simular abono" }),
		).toBeDisabled();
	});
});
