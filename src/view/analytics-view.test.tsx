// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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

import { PeriodProvider } from "@/src/features/analytics/period/period-context";
import { ANALYTICS_ENDPOINT } from "@/src/features/analytics/services/analytics-service";
import {
	ANOMALIES_FIXTURE,
	CATEGORY_DISTRIBUTION_FIXTURE,
	COMPARISON_FIXTURE,
	MONTHLY_FLOW_FIXTURE,
	NET_WORTH_EVOLUTION_FIXTURE,
	PERIOD_FIXTURE,
	SAVINGS_PROGRESS_FIXTURE,
} from "@/src/features/analytics/utils/test-fixtures";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import AnalyticsView from "./analytics-view";

const nav = vi.hoisted(() => ({
	pathname: "/dashboard/analitica",
	search: "",
	replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	usePathname: () => nav.pathname,
	useRouter: () => ({ replace: nav.replace }),
	useSearchParams: () => new URLSearchParams(nav.search),
}));

const EMPTY_MONTHLY_FLOW = {
	period: PERIOD_FIXTURE,
	byCurrency: [],
};

const EMPTY_CATEGORY_DISTRIBUTION = {
	period: PERIOD_FIXTURE,
	type: "EXPENSE",
	byCurrency: [],
};

const EMPTY_NET_WORTH = {
	period: PERIOD_FIXTURE,
	granularity: "DAY",
	byCurrency: [],
};

const EMPTY_SAVINGS = {
	period: PERIOD_FIXTURE,
	byCurrency: [],
};

const EMPTY_COMPARISON = {
	mode: "PREVIOUS_PERIOD",
	currentPeriod: PERIOD_FIXTURE,
	previousPeriod: COMPARISON_FIXTURE.previousPeriod,
	byCurrency: [],
	byCategory: [],
};

const EMPTY_ANOMALIES = {
	...ANOMALIES_FIXTURE,
	pagination: { total: 0, limit: 20, offset: 0, hasMore: false },
	categoryStats: [],
	trends: [],
	anomalies: [],
};

function success<T>(data: T) {
	return HttpResponse.json({
		status: "success",
		data,
		message: "Operación exitosa",
	});
}

function renderAnalytics() {
	return renderWithProviders(
		<PeriodProvider>
			<AnalyticsView />
		</PeriodProvider>,
	);
}

let requests: URL[] = [];

function installDefaultHandlers() {
	requests = [];
	server.use(
		http.get(
			apiUrl(`${ANALYTICS_ENDPOINT}/series/monthly-flow`),
			({ request }) => {
				requests.push(new URL(request.url));
				return success(MONTHLY_FLOW_FIXTURE);
			},
		),
		http.get(
			apiUrl(`${ANALYTICS_ENDPOINT}/series/category-distribution`),
			({ request }) => {
				const url = new URL(request.url);
				requests.push(url);
				const type =
					url.searchParams.get("type") === "INCOME" ? "INCOME" : "EXPENSE";
				return success({ ...CATEGORY_DISTRIBUTION_FIXTURE, type });
			},
		),
		http.get(
			apiUrl(`${ANALYTICS_ENDPOINT}/series/net-worth-evolution`),
			({ request }) => {
				requests.push(new URL(request.url));
				return success(NET_WORTH_EVOLUTION_FIXTURE);
			},
		),
		http.get(
			apiUrl(`${ANALYTICS_ENDPOINT}/series/savings-progress`),
			({ request }) => {
				requests.push(new URL(request.url));
				return success(SAVINGS_PROGRESS_FIXTURE);
			},
		),
		http.get(apiUrl(`${ANALYTICS_ENDPOINT}/compare`), ({ request }) => {
			requests.push(new URL(request.url));
			return success(COMPARISON_FIXTURE);
		}),
		http.get(apiUrl(`${ANALYTICS_ENDPOINT}/anomalies`), ({ request }) => {
			requests.push(new URL(request.url));
			return success(ANOMALIES_FIXTURE);
		}),
	);
}

function requestedFor(path: string): URL[] {
	return requests.filter(
		(url) => url.pathname === `${ANALYTICS_ENDPOINT}${path}`,
	);
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	nav.search = "";
	nav.replace.mockReset();
	installDefaultHandlers();
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});

afterAll(() => {
	close();
});

describe("AnalyticsView (S1, S4, S6)", () => {
	test("aplica el periodo global a las seis consultas y muestra descripciones, gráficas y tablas", async () => {
		nav.search = "preset=CUSTOM&from=2026-01-01&to=2026-03-31";

		renderAnalytics();

		expect(
			screen.getByRole("heading", { level: 2, name: "Analítica" }),
		).toBeVisible();

		expect(
			await screen.findByRole("heading", { name: "Flujo mensual" }),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Distribución por categoría" }),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Evolución del patrimonio" }),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Progreso de ahorro" }),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Comparación de periodos" }),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Gastos inusuales y tendencias" }),
		).toBeVisible();

		expect(
			screen.getByText(
				"Ingresos, gastos y flujo neto por mes y moneda, con los valores agregados por el servidor.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"Participación de cada categoría en el total del periodo, con alternador entre gastos e ingresos.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"Activos, pasivos y patrimonio neto a lo largo del periodo según la granularidad elegida.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"Avance de cada meta de ahorro y evolución acumulada de aportes y retiros por moneda.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"Variación de ingresos, gastos, flujo neto y patrimonio frente al periodo de comparación, sin mezclar monedas.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"Detección explicable de gastos atípicos por categoría y moneda: cada alerta muestra la media, el umbral y la desviación que la sustentan.",
			),
		).toBeVisible();

		await screen.findByRole("table", {
			name: "Datos de flujo mensual por moneda",
		});
		await screen.findByRole("table", {
			name: "Datos de distribución por categoría por moneda",
		});
		await screen.findByRole("table", {
			name: "Datos de evolución del patrimonio por moneda",
		});
		await screen.findByRole("table", { name: "Metas de ahorro por moneda" });
		await screen.findByRole("table", { name: "Variaciones de COP" });
		await screen.findByRole("table", {
			name: "Datos de gastos inusuales detectados",
		});

		expect(
			screen.getByRole("img", {
				name: "Gráfica de flujo mensual de COP",
			}),
		).toBeVisible();
		expect(
			screen.getByRole("img", {
				name: "Gráfica de distribución por categoría de COP",
			}),
		).toBeVisible();
		expect(
			screen.getByRole("img", {
				name: "Gráfica de evolución del patrimonio de COP",
			}),
		).toBeVisible();
		expect(
			screen.getByRole("img", {
				name: "Gráfica de línea de tiempo de ahorro de COP",
			}),
		).toBeVisible();
		expect(
			screen.getByRole("img", {
				name: "Gráfica de comparación de COP",
			}),
		).toBeVisible();
		expect(
			screen.getByRole("img", {
				name: "Gráfica de gastos inusuales de COP",
			}),
		).toBeVisible();

		const monthlyTable = screen.getByRole("table", {
			name: "Datos de flujo mensual por moneda",
		});
		expect(within(monthlyTable).getByText("nov 2026")).toBeVisible();
		expect(
			within(monthlyTable).getAllByText("$12.000.000").length,
		).toBeGreaterThan(0);

		const categoryTable = screen.getByRole("table", {
			name: "Datos de distribución por categoría por moneda",
		});
		expect(within(categoryTable).getByText("Alimentación")).toBeVisible();

		const netWorthTable = screen.getByRole("table", {
			name: "Datos de evolución del patrimonio por moneda",
		});
		expect(within(netWorthTable).getByText("$61.000.000")).toBeVisible();

		const goalsTable = screen.getByRole("table", {
			name: "Metas de ahorro por moneda",
		});
		expect(within(goalsTable).getByText("Viaje a Japón")).toBeVisible();
		const timelineTable = screen.getByRole("table", {
			name: "Línea de tiempo de ahorro por moneda",
		});
		expect(within(timelineTable).getByText("$5.000.000")).toBeVisible();

		const comparisonTable = screen.getByRole("table", {
			name: "Variaciones de COP",
		});
		expect(within(comparisonTable).getAllByText(/Sube/).length).toBeGreaterThan(
			0,
		);
		expect(
			within(comparisonTable).getAllByText(/\+9 %/).length,
		).toBeGreaterThan(0);
		const usdComparisonTable = screen.getByRole("table", {
			name: "Variaciones de USD",
		});
		expect(within(usdComparisonTable).getByText(/Baja/)).toBeVisible();
		expect(
			screen.getByRole("table", { name: "Variaciones por categoría" }),
		).toBeVisible();

		const anomaliesTable = screen.getByRole("table", {
			name: "Datos de gastos inusuales detectados",
		});
		expect(
			within(anomaliesTable).getByText(/Gasto 2.7x por encima/),
		).toBeVisible();
		expect(within(anomaliesTable).getByText("$513.333")).toBeVisible();
		expect(within(anomaliesTable).getByText("$333.333")).toBeVisible();
		expect(within(anomaliesTable).getByText("$90.000")).toBeVisible();
		expect(
			screen.getByRole("table", { name: "Tendencias por categoría" }),
		).toBeVisible();
		expect(
			screen.getByText(
				"Configuración aplicada: 2 desviaciones · muestra mínima 3 · relación mínima 1.5 · 90 días de referencia",
			),
		).toBeVisible();

		const paths = [
			"/series/monthly-flow",
			"/series/category-distribution",
			"/series/net-worth-evolution",
			"/series/savings-progress",
			"/compare",
			"/anomalies",
		];
		for (const path of paths) {
			const matched = requestedFor(path);
			expect(matched.length).toBeGreaterThan(0);
			expect(matched[0]?.searchParams.get("preset")).toBe("CUSTOM");
			expect(matched[0]?.searchParams.get("from")).toBe("2026-01-01");
			expect(matched[0]?.searchParams.get("to")).toBe("2026-03-31");
		}
	});

	test("alterna la distribución por categoría entre gasto e ingreso", async () => {
		const user = userEvent.setup();
		renderAnalytics();

		await screen.findByRole("table", {
			name: "Datos de distribución por categoría por moneda",
		});
		expect(
			requestedFor("/series/category-distribution")[0]?.searchParams.get(
				"type",
			),
		).toBe("EXPENSE");

		const expenseButton = screen.getByRole("button", { name: "Gasto" });
		const incomeButton = screen.getByRole("button", { name: "Ingreso" });
		expect(expenseButton).toHaveAttribute("aria-pressed", "true");
		expect(incomeButton).toHaveAttribute("aria-pressed", "false");

		await user.click(incomeButton);

		await waitFor(() =>
			expect(
				requestedFor("/series/category-distribution").some(
					(url) => url.searchParams.get("type") === "INCOME",
				),
			).toBe(true),
		);
		expect(incomeButton).toHaveAttribute("aria-pressed", "true");
	});

	test("cambia granularidad de patrimonio y modo de comparación", async () => {
		const user = userEvent.setup();
		renderAnalytics();

		await screen.findByRole("table", {
			name: "Datos de evolución del patrimonio por moneda",
		});
		expect(
			requestedFor("/series/net-worth-evolution")[0]?.searchParams.get(
				"granularity",
			),
		).toBe("AUTO");

		await user.click(screen.getByRole("button", { name: /Granularidad/ }));
		await user.click(await screen.findByRole("option", { name: "Semanal" }));

		await waitFor(() =>
			expect(
				requestedFor("/series/net-worth-evolution").some(
					(url) => url.searchParams.get("granularity") === "WEEK",
				),
			).toBe(true),
		);

		expect(requestedFor("/compare")[0]?.searchParams.get("mode")).toBe(
			"PREVIOUS_PERIOD",
		);

		await user.click(
			screen.getByRole("button", { name: /Modo de comparación/ }),
		);
		await user.click(
			await screen.findByRole("option", { name: "Año contra año" }),
		);

		await waitFor(() =>
			expect(
				requestedFor("/compare").some(
					(url) => url.searchParams.get("mode") === "YEAR_OVER_YEAR",
				),
			).toBe(true),
		);
	});

	test("aplica la configuración visible de anomalías", async () => {
		const user = userEvent.setup();
		renderAnalytics();

		await screen.findByRole("table", {
			name: "Datos de gastos inusuales detectados",
		});
		const firstAnomalies = requestedFor("/anomalies")[0];
		expect(firstAnomalies?.searchParams.get("stdDevMultiplier")).toBe("2");
		expect(firstAnomalies?.searchParams.get("minSampleSize")).toBe("3");
		expect(firstAnomalies?.searchParams.get("minRatioToMean")).toBe("1.5");
		expect(firstAnomalies?.searchParams.get("baselineDays")).toBe("90");

		fireEvent.change(screen.getByLabelText("Desviaciones estándar"), {
			target: { value: "2.5" },
		});
		fireEvent.change(screen.getByLabelText("Muestra mínima"), {
			target: { value: "4" },
		});
		fireEvent.change(screen.getByLabelText("Relación mínima vs media"), {
			target: { value: "1.8" },
		});
		fireEvent.change(screen.getByLabelText("Días de referencia"), {
			target: { value: "120" },
		});

		await user.click(
			screen.getByRole("button", { name: "Aplicar configuración" }),
		);

		await waitFor(() =>
			expect(
				requestedFor("/anomalies").some(
					(url) =>
						url.searchParams.get("stdDevMultiplier") === "2.5" &&
						url.searchParams.get("minSampleSize") === "4" &&
						url.searchParams.get("minRatioToMean") === "1.8" &&
						url.searchParams.get("baselineDays") === "120",
				),
			).toBe(true),
		);
	});

	test("muestra estados vacíos independientes por sección", async () => {
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/series/monthly-flow`), () =>
				success(EMPTY_MONTHLY_FLOW),
			),
			http.get(
				apiUrl(`${ANALYTICS_ENDPOINT}/series/category-distribution`),
				() => success(EMPTY_CATEGORY_DISTRIBUTION),
			),
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/series/net-worth-evolution`), () =>
				success(EMPTY_NET_WORTH),
			),
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/series/savings-progress`), () =>
				success(EMPTY_SAVINGS),
			),
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/compare`), () =>
				success(EMPTY_COMPARISON),
			),
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/anomalies`), () =>
				success(EMPTY_ANOMALIES),
			),
		);

		renderAnalytics();

		expect(
			await screen.findByText(
				"No hay datos de flujo mensual para el periodo seleccionado.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"No hay datos de categorías para este tipo en el periodo seleccionado.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"No hay datos de patrimonio para el periodo seleccionado.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"No hay metas de ahorro con datos en el periodo seleccionado.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"No hay datos para comparar en el periodo seleccionado.",
			),
		).toBeVisible();
		expect(
			screen.getByText(
				"No se detectaron gastos inusuales ni tendencias en el periodo seleccionado.",
			),
		).toBeVisible();
	});

	test("muestra carga, error con reintento por sección sin romper las demás", async () => {
		let attempts = 0;
		server.use(
			http.get(
				apiUrl(`${ANALYTICS_ENDPOINT}/series/monthly-flow`),
				async () => {
					attempts += 1;
					if (attempts === 1) {
						await new Promise((resolve) => setTimeout(resolve, 20));
						return HttpResponse.json(
							{
								status: "error",
								data: null,
								message: "",
								errors: { code: "INVALID_ANALYTICS_QUERY", fields: null },
							},
							{ status: 400 },
						);
					}
					return success(MONTHLY_FLOW_FIXTURE);
				},
			),
		);
		const user = userEvent.setup();

		renderAnalytics();

		expect(screen.getByText("Cargando flujo mensual…")).toBeVisible();
		expect(
			await screen.findByText(
				"Los parámetros de consulta analítica no son válidos.",
			),
		).toBeVisible();
		expect(
			await screen.findByRole("table", {
				name: "Datos de distribución por categoría por moneda",
			}),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		await waitFor(() =>
			expect(
				screen.getByRole("table", {
					name: "Datos de flujo mensual por moneda",
				}),
			).toBeVisible(),
		);
		expect(
			screen.queryByText(
				"Los parámetros de consulta analítica no son válidos.",
			),
		).toBeNull();
	});
});
