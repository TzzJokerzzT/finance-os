// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { fireEvent, screen, waitFor } from "@testing-library/react";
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
import { PeriodProvider } from "@/src/features/analytics/period/period-context";
import { CATEGORIES_ENDPOINT } from "@/src/features/movements/services/category-service";
import { REPORTS_ENDPOINT } from "@/src/features/reports/services/report-service";
import {
	ANNUAL_EXPORT_CREATED_FIXTURE,
	REPORT_CATALOG_FIXTURE,
	REPORT_EXPORT_CREATED_FIXTURE,
	REPORT_PREVIEW_FIXTURE,
} from "@/src/features/reports/utils/test-fixtures";
import type {
	ReportCatalogView,
	ReportPreviewView,
} from "@/src/features/reports/utils/types";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import ReportsView from "./reports-view";

const navigationState = vi.hoisted(() => ({
	searchParams: new URLSearchParams(),
	replacedUrls: [] as string[],
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({
		replace: (url: string) => {
			navigationState.replacedUrls.push(url);
			const queryIndex = url.indexOf("?");
			navigationState.searchParams = new URLSearchParams(
				queryIndex === -1 ? "" : url.slice(queryIndex + 1),
			);
		},
	}),
	usePathname: () => "/dashboard/reportes",
	useSearchParams: () => navigationState.searchParams,
}));

const ACCOUNT: Account = {
	id: "acc_1",
	workspaceId: "ws_1",
	ledgerAccountId: "led_1",
	name: "Ahorro principal",
	institution: "Bancolombia",
	type: "SAVINGS",
	nature: "ASSET",
	currency: "COP",
	initialBalance: 1000000,
	currentBalance: 1500000,
	openedAt: "2024-01-15T00:00:00.000Z",
	isActive: true,
	creditLimit: null,
	availableCredit: null,
	billingDay: null,
	paymentDueDay: null,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

const CATEGORY = {
	id: "cat_1",
	workspaceId: "ws_1",
	parentId: null,
	ledgerAccountId: "led_cat_1",
	name: "Alimentación",
	type: "EXPENSE",
	isSystem: false,
	isActive: true,
	createdAt: "2024-01-15T10:00:00.000Z",
	updatedAt: "2024-01-15T10:00:00.000Z",
};

function success<T>(data: T, message = "Ok", status = 200) {
	return HttpResponse.json({ status: "success", data, message }, { status });
}

function errorBody(code: string, message = "Error") {
	return {
		status: "error",
		data: null,
		message,
		errors: { code, fields: null },
	};
}

function setUrl(params: Record<string, string>) {
	navigationState.searchParams = new URLSearchParams(params);
}

function renderView() {
	return renderWithProviders(
		<PeriodProvider>
			<ReportsView />
		</PeriodProvider>,
	);
}

type ExportRequestBody = {
	reportType: string;
	format: string;
	filters: Record<string, unknown>;
};

interface SetupOptions {
	catalog?: ReportCatalogView;
	preview?:
		| ReportPreviewView
		| ((body: unknown) => ReportPreviewView | Promise<ReportPreviewView>);
	catalogHandler?: () => Response | Promise<Response>;
	previewHandler?: (body: unknown) => Response | Promise<Response>;
	exportHandler?: (body: ExportRequestBody) => Response | Promise<Response>;
	annualHandler?: (body: unknown) => Response | Promise<Response>;
}

function setupReports(options: SetupOptions = {}) {
	const { exportHandler, annualHandler } = options;

	server.use(
		http.get(apiUrl(`${REPORTS_ENDPOINT}/catalog`), () =>
			options.catalogHandler
				? options.catalogHandler()
				: success(options.catalog ?? REPORT_CATALOG_FIXTURE),
		),
		http.post(apiUrl(`${REPORTS_ENDPOINT}/preview`), async ({ request }) => {
			const body = await request.json();

			if (options.previewHandler) {
				return options.previewHandler(body);
			}

			if (typeof options.preview === "function") {
				return success(await options.preview(body));
			}

			return success(options.preview ?? REPORT_PREVIEW_FIXTURE);
		}),
		...(exportHandler
			? [
					http.post(
						apiUrl(`${REPORTS_ENDPOINT}/export`),
						async ({ request }) => {
							const body = (await request.json()) as ExportRequestBody;
							return exportHandler(body);
						},
					),
				]
			: []),
		...(annualHandler
			? [
					http.post(
						apiUrl(`${REPORTS_ENDPOINT}/annual/export`),
						async ({ request }) => {
							const body = await request.json();
							return annualHandler(body);
						},
					),
				]
			: []),
		http.get(apiUrl(ACCOUNTS_ENDPOINT), () =>
			success({
				items: [ACCOUNT],
				pagination: { total: 1, limit: 100, offset: 0 },
			}),
		),
		http.get(apiUrl(CATEGORIES_ENDPOINT), () =>
			success({
				items: [CATEGORY],
				tree: [{ ...CATEGORY, children: [] }],
			}),
		),
	);
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	navigationState.searchParams = new URLSearchParams();
	navigationState.replacedUrls.length = 0;
	vi.spyOn(window, "open").mockImplementation(() => null);
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
});

afterAll(() => {
	close();
});

describe("ReportsView (S2, S3, S4, S5, S7, S8)", () => {
	test("carga el catálogo, selecciona el primer reporte y pinta la vista previa con el periodo global", async () => {
		const previewBodies: unknown[] = [];

		setupReports({
			previewHandler: (body) => {
				previewBodies.push(body);
				return success(REPORT_PREVIEW_FIXTURE);
			},
		});

		renderView();

		expect(
			await screen.findByRole("heading", {
				name: "Historial de transacciones",
			}),
		).toBeVisible();
		await waitFor(() => expect(previewBodies).toHaveLength(1));
		expect(previewBodies[0]).toEqual({
			reportType: "TRANSACTIONS",
			filters: { preset: "THIS_MONTH" },
		});

		expect(screen.getByText("2026-11-01 a 2026-11-30")).toBeVisible();
		expect(screen.getByText(/8 filas/)).toBeVisible();
		expect(screen.getByText(/50000/)).toBeVisible();
		expect(screen.getByText("Totales por moneda")).toBeVisible();
		expect(screen.getAllByText("COP").length).toBeGreaterThan(0);
		expect(screen.getAllByText("$5.000.000").length).toBeGreaterThan(0);
		expect(screen.getByText("$3.000.000")).toBeVisible();

		expect(screen.getByText("Detalle de transacciones")).toBeVisible();
		expect(
			screen.getByRole("table", { name: "Detalle de transacciones" }),
		).toBeVisible();
		expect(
			screen.getByRole("columnheader", { name: "Descripción" }),
		).toBeVisible();
		expect(screen.getByRole("columnheader", { name: "Monto" })).toBeVisible();
		expect(screen.getByText("Nómina noviembre")).toBeVisible();
		expect(screen.getByText("Arriendo apartamento")).toBeVisible();
		expect(screen.getByText("−$1.800.000")).toBeVisible();
	});

	test("envía el rango CUSTOM global solo con las claves permitidas", async () => {
		const previewBodies: unknown[] = [];

		setUrl({
			preset: "CUSTOM",
			from: "2026-01-01",
			to: "2026-01-31",
		});
		setupReports({
			previewHandler: (body) => {
				previewBodies.push(body);
				return success(REPORT_PREVIEW_FIXTURE);
			},
		});

		renderView();

		await waitFor(() => expect(previewBodies).toHaveLength(1));
		expect(previewBodies[0]).toEqual({
			reportType: "TRANSACTIONS",
			filters: { preset: "CUSTOM", from: "2026-01-01", to: "2026-01-31" },
		});
	});

	test("al elegir BALANCES muestra solo sus filtros y el cuerpo descarta los no permitidos", async () => {
		const previewBodies: Array<{
			reportType: string;
			filters: Record<string, unknown>;
		}> = [];

		setupReports({
			previewHandler: (body) => {
				previewBodies.push(
					body as { reportType: string; filters: Record<string, unknown> },
				);
				return success({ ...REPORT_PREVIEW_FIXTURE, reportType: "BALANCES" });
			},
		});

		const user = userEvent.setup();
		renderView();

		await screen.findByRole("heading", { name: "Historial de transacciones" });
		await user.click(
			screen.getByRole("button", {
				name: /Saldos de cuentas y patrimonio neto/,
			}),
		);

		await waitFor(() =>
			expect(previewBodies.some((body) => body.reportType === "BALANCES")).toBe(
				true,
			),
		);

		expect(screen.getByLabelText("Fecha de corte")).toBeVisible();
		expect(screen.getByRole("button", { name: /Moneda/ })).toBeVisible();
		expect(screen.getByRole("button", { name: /Cuenta/ })).toBeVisible();
		expect(
			screen.getByRole("checkbox", { name: "Incluir cuentas inactivas" }),
		).toBeVisible();
		expect(screen.queryByRole("button", { name: /Categoría/ })).toBeNull();
		expect(
			screen.queryByRole("button", { name: /Tipo de transacción/ }),
		).toBeNull();
		expect(screen.queryByLabelText("Deuda")).toBeNull();
		expect(
			screen.queryByRole("button", { name: /Estado de la deuda/ }),
		).toBeNull();
		expect(
			screen.queryByRole("button", { name: /Estado de la meta/ }),
		).toBeNull();
		expect(screen.queryByLabelText("Año del reporte")).toBeNull();

		const balancesBody = previewBodies.find(
			(body) => body.reportType === "BALANCES",
		);
		expect(balancesBody?.filters).not.toHaveProperty("preset");
		expect(balancesBody?.filters).not.toHaveProperty("categoryIds");

		fireEvent.change(screen.getByLabelText("Fecha de corte"), {
			target: { value: "2026-11-30" },
		});

		await user.click(screen.getByRole("button", { name: /Moneda/ }));
		await user.click(await screen.findByRole("option", { name: "COP" }));

		await user.click(screen.getByRole("button", { name: /Cuenta/ }));
		await user.click(
			await screen.findByRole("option", { name: "Ahorro principal" }),
		);

		await user.click(
			screen.getByRole("checkbox", { name: "Incluir cuentas inactivas" }),
		);

		await waitFor(() => {
			const last = previewBodies.at(-1);
			expect(last).toEqual({
				reportType: "BALANCES",
				filters: {
					asOf: "2026-11-30",
					currency: "COP",
					accountIds: ["acc_1"],
					includeInactive: true,
				},
			});
		});
	});

	test("muestra limitMessage y deshabilita Exportar Excel y Exportar PDF cuando exceedsLimit", async () => {
		const exportBodies: unknown[] = [];
		const limitMessage =
			"La consulta arroja 60000 filas y supera el máximo permitido de 50000. Reduce el rango o aplica más filtros antes de exportar.";

		setupReports({
			preview: {
				...REPORT_PREVIEW_FIXTURE,
				rowCount: 60000,
				exceedsLimit: true,
				limitMessage,
			},
			exportHandler: (body) => {
				exportBodies.push(body);
				return success(REPORT_EXPORT_CREATED_FIXTURE, "Reporte generado", 201);
			},
		});

		renderView();

		expect(await screen.findByText(limitMessage)).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Exportar Excel" }),
		).toBeDisabled();
		expect(screen.getByRole("button", { name: "Exportar PDF" })).toBeDisabled();
		expect(exportBodies).toHaveLength(0);
	});

	test("Exportar Excel/PDF llama POST /reports/export, abre solo URL http(s) y muestra archivo, formato y tamaño", async () => {
		const exportBodies: Array<{
			reportType: string;
			format: string;
			filters: Record<string, unknown>;
		}> = [];

		setupReports({
			exportHandler: (body) => {
				exportBodies.push(body);

				return success(
					{
						...REPORT_EXPORT_CREATED_FIXTURE,
						format: body.format,
						filename:
							body.format === "PDF"
								? "financeos-historial-transacciones-2026-11-01_a_2026-11-30.pdf"
								: REPORT_EXPORT_CREATED_FIXTURE.filename,
						sizeBytes: 2048,
					},
					"Reporte generado",
					201,
				);
			},
		});

		const user = userEvent.setup();
		renderView();

		await screen.findByRole("heading", { name: "Historial de transacciones" });

		await user.click(screen.getByRole("button", { name: "Exportar Excel" }));

		await waitFor(() => expect(exportBodies).toHaveLength(1));
		expect(exportBodies[0]).toEqual({
			reportType: "TRANSACTIONS",
			format: "XLSX",
			filters: { preset: "THIS_MONTH" },
		});
		expect(window.open).toHaveBeenCalledWith(
			REPORT_EXPORT_CREATED_FIXTURE.downloadUrl,
			"_blank",
			"noopener,noreferrer",
		);
		expect(
			await screen.findByText(
				new RegExp(REPORT_EXPORT_CREATED_FIXTURE.filename),
			),
		).toBeVisible();
		expect(screen.getAllByText(/XLSX/).length).toBeGreaterThan(0);
		expect(screen.getByText(/2,0 KB/)).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Exportar PDF" }));

		await waitFor(() => expect(exportBodies).toHaveLength(2));
		expect(exportBodies[1]).toEqual({
			reportType: "TRANSACTIONS",
			format: "PDF",
			filters: { preset: "THIS_MONTH" },
		});
		expect(window.open).toHaveBeenCalledTimes(2);
	});

	test("no abre una URL de descarga que no sea http(s) y muestra el error en español", async () => {
		setupReports({
			exportHandler: () =>
				success(
					{
						...REPORT_EXPORT_CREATED_FIXTURE,
						downloadUrl: "javascript:alert(1)",
					},
					"Reporte generado",
					201,
				),
		});

		const user = userEvent.setup();
		renderView();

		await screen.findByRole("heading", { name: "Historial de transacciones" });
		await user.click(screen.getByRole("button", { name: "Exportar Excel" }));

		expect(
			await screen.findByText(
				"El enlace de descarga del reporte no es válido.",
			),
		).toBeVisible();
		expect(window.open).not.toHaveBeenCalled();
	});

	test("muestra el error de exportación mapeado sin cerrar la vista", async () => {
		setupReports({
			exportHandler: () =>
				HttpResponse.json(errorBody("REPORT_ROW_LIMIT_EXCEEDED"), {
					status: 422,
				}),
		});

		const user = userEvent.setup();
		renderView();

		await screen.findByRole("heading", { name: "Historial de transacciones" });
		await user.click(screen.getByRole("button", { name: "Exportar Excel" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"El reporte supera el límite máximo de filas permitido. Reduce el rango o aplica más filtros.",
		);
		expect(
			screen.getByRole("heading", { name: "Historial de transacciones" }),
		).toBeVisible();
		expect(window.open).not.toHaveBeenCalled();
	});

	test("muestra carga, error de vista previa y Reintentar vuelve a consultar hasta pintar", async () => {
		const previewBodies: unknown[] = [];
		let attempts = 0;

		setupReports({
			previewHandler: async (body) => {
				previewBodies.push(body);
				attempts += 1;

				if (attempts === 1) {
					await new Promise((resolve) => setTimeout(resolve, 10));
					return HttpResponse.json(errorBody("REPORT_RANGE_LIMIT_EXCEEDED"), {
						status: 422,
					});
				}

				return success(REPORT_PREVIEW_FIXTURE);
			},
		});

		const user = userEvent.setup();
		renderView();

		expect(
			await screen.findByText("Calculando la vista previa del reporte"),
		).toBeVisible();
		expect(
			await screen.findByText(
				"El rango de fechas supera el límite máximo permitido. Reduce el rango o aplica más filtros.",
			),
		).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(
			await screen.findByRole("heading", {
				name: "Historial de transacciones",
			}),
		).toBeVisible();
		expect(previewBodies).toHaveLength(2);
	});

	test("muestra error al cargar catálogo y Reintentar recarga los reportes", async () => {
		let attempts = 0;

		setupReports({
			catalogHandler: () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(errorBody("REPORT_NOT_FOUND"), {
						status: 404,
					});
				}

				return success(REPORT_CATALOG_FIXTURE);
			},
		});

		const user = userEvent.setup();
		renderView();

		expect(
			await screen.findByText("No encontramos el tipo de reporte solicitado."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(
			await screen.findByRole("heading", {
				name: "Historial de transacciones",
			}),
		).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("muestra estado vacío de secciones sin filas de muestra", async () => {
		setupReports({
			preview: {
				...REPORT_PREVIEW_FIXTURE,
				rowCount: 0,
				totalsByCurrency: [],
				sections: [
					{
						key: "Transacciones",
						title: "Detalle de transacciones",
						rowCount: 0,
						columns: [
							{ key: "description", header: "Descripción", type: "text" },
						],
						sampleRows: [],
					},
				],
			},
		});

		renderView();

		expect(await screen.findByText("Sin filas para mostrar.")).toBeVisible();
		expect(screen.getByText("Sin totales por moneda.")).toBeVisible();
	});
});

describe("ReportsView annual consolidated report (S6)", () => {
	test("exporta el anual con POST /reports/annual/export, abre la URL prefirmada y muestra el nombre del archivo con el año", async () => {
		const annualBodies: unknown[] = [];

		setupReports();
		server.use(
			http.post(
				apiUrl(`${REPORTS_ENDPOINT}/annual/export`),
				async ({ request }) => {
					annualBodies.push(await request.json());
					return success(
						ANNUAL_EXPORT_CREATED_FIXTURE,
						"Reporte anual generado",
						201,
					);
				},
			),
		);

		const user = userEvent.setup();
		renderView();

		expect(
			await screen.findByRole("heading", {
				name: "Reporte anual consolidado",
			}),
		).toBeVisible();

		const yearInput = screen.getByLabelText("Año");
		fireEvent.change(yearInput, { target: { value: "2025" } });

		await user.click(screen.getByRole("button", { name: /Formato/ }));
		await user.click(await screen.findByRole("option", { name: "PDF" }));

		await user.click(
			screen.getByRole("button", { name: "Exportar reporte anual" }),
		);

		await waitFor(() => expect(annualBodies).toHaveLength(1));
		expect(annualBodies[0]).toEqual({ year: 2025, format: "PDF" });
		expect(window.open).toHaveBeenCalledWith(
			ANNUAL_EXPORT_CREATED_FIXTURE.downloadUrl,
			"_blank",
			"noopener,noreferrer",
		);
		expect(
			await screen.findByText(
				new RegExp(ANNUAL_EXPORT_CREATED_FIXTURE.filename),
			),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Historial de transacciones" }),
		).toBeVisible();
	});

	test("valida el rango del año y mapea REPORT_FUTURE_YEAR_NOT_ALLOWED del servidor", async () => {
		const annualBodies: Array<{ year: number; format: string }> = [];

		setupReports();
		server.use(
			http.post(
				apiUrl(`${REPORTS_ENDPOINT}/annual/export`),
				async ({ request }) => {
					const body = (await request.json()) as {
						year: number;
						format: string;
					};
					annualBodies.push(body);
					return HttpResponse.json(
						errorBody("REPORT_FUTURE_YEAR_NOT_ALLOWED"),
						{ status: 422 },
					);
				},
			),
		);

		const user = userEvent.setup();
		renderView();

		await screen.findByRole("heading", { name: "Reporte anual consolidado" });

		fireEvent.change(screen.getByLabelText("Año"), {
			target: { value: "1969" },
		});
		await user.click(
			screen.getByRole("button", { name: "Exportar reporte anual" }),
		);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"El año debe ser un número entero entre 1970 y 2200.",
		);
		expect(annualBodies).toHaveLength(0);

		fireEvent.change(screen.getByLabelText("Año"), {
			target: { value: "2200" },
		});
		await user.click(
			screen.getByRole("button", { name: "Exportar reporte anual" }),
		);

		await waitFor(() => expect(annualBodies).toHaveLength(1));
		expect(annualBodies[0]).toEqual({ year: 2200, format: "XLSX" });
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"No es posible generar un reporte anual para un año futuro.",
		);
		expect(window.open).not.toHaveBeenCalled();
	});
});
