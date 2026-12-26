// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { isAxiosError } from "axios";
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

import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";

import {
	ANNUAL_EXPORT_CREATED_FIXTURE,
	REPORT_CATALOG_FIXTURE,
	REPORT_EXPORT_CREATED_FIXTURE,
	REPORT_EXPORT_DOWNLOAD_FIXTURE,
	REPORT_PREVIEW_FIXTURE,
} from "../utils/test-fixtures";
import {
	exportAnnualReport,
	exportReport,
	getReportCatalog,
	getReportExportDownload,
	previewReport,
	REPORTS_ENDPOINT,
} from "./report-service";

function success<T>(data: T, message = "Operación exitosa", status = 200) {
	return HttpResponse.json({ status: "success", data, message }, { status });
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
});

afterAll(() => {
	close();
});

describe("report-service", () => {
	test("getReportCatalog hace GET /reports/catalog y desempaqueta data.data", async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(apiUrl(`${REPORTS_ENDPOINT}/catalog`), ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				return success(REPORT_CATALOG_FIXTURE);
			}),
		);

		const result = await getReportCatalog();

		expect(requestedPath).toBe(`${REPORTS_ENDPOINT}/catalog`);
		expect(result).toEqual(REPORT_CATALOG_FIXTURE);
	});

	test("previewReport hace POST /reports/preview con reportType y filters", async () => {
		let requestedPath: string | undefined;
		let body: unknown;

		server.use(
			http.post(apiUrl(`${REPORTS_ENDPOINT}/preview`), async ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				body = await request.json();
				return success(REPORT_PREVIEW_FIXTURE);
			}),
		);

		const payload = {
			reportType: "TRANSACTIONS" as const,
			filters: { preset: "THIS_MONTH" as const, currency: "COP" },
		};
		const result = await previewReport(payload);

		expect(requestedPath).toBe(`${REPORTS_ENDPOINT}/preview`);
		expect(body).toEqual(payload);
		expect(result).toEqual(REPORT_PREVIEW_FIXTURE);
	});

	test("exportReport hace POST /reports/export con reportType, format y filters", async () => {
		let requestedPath: string | undefined;
		let body: unknown;

		server.use(
			http.post(apiUrl(`${REPORTS_ENDPOINT}/export`), async ({ request }) => {
				requestedPath = new URL(request.url).pathname;
				body = await request.json();
				return success(REPORT_EXPORT_CREATED_FIXTURE, "Reporte generado", 201);
			}),
		);

		const payload = {
			reportType: "FINANCIAL_SUMMARY" as const,
			format: "PDF" as const,
			filters: { preset: "THIS_MONTH" as const, currency: "COP" },
		};
		const result = await exportReport(payload);

		expect(requestedPath).toBe(`${REPORTS_ENDPOINT}/export`);
		expect(body).toEqual(payload);
		expect(result).toEqual(REPORT_EXPORT_CREATED_FIXTURE);
	});

	test("exportAnnualReport hace POST /reports/annual/export y omite currency si no viene", async () => {
		const bodies: unknown[] = [];

		server.use(
			http.post(
				apiUrl(`${REPORTS_ENDPOINT}/annual/export`),
				async ({ request }) => {
					bodies.push(await request.json());
					return success(
						ANNUAL_EXPORT_CREATED_FIXTURE,
						"Reporte anual generado",
						201,
					);
				},
			),
		);

		const withoutCurrency = await exportAnnualReport({
			year: 2025,
			format: "PDF",
		});
		const withCurrency = await exportAnnualReport({
			year: 2024,
			format: "XLSX",
			currency: "COP",
		});

		expect(bodies).toEqual([
			{ year: 2025, format: "PDF" },
			{ year: 2024, format: "XLSX", currency: "COP" },
		]);
		expect(withoutCurrency).toEqual(ANNUAL_EXPORT_CREATED_FIXTURE);
		expect(withCurrency).toEqual(ANNUAL_EXPORT_CREATED_FIXTURE);
	});

	test("getReportExportDownload hace GET /reports/exports/{id}/download", async () => {
		let requestedPath: string | undefined;

		server.use(
			http.get(
				apiUrl(`${REPORTS_ENDPOINT}/exports/export_1/download`),
				({ request }) => {
					requestedPath = new URL(request.url).pathname;
					return success(REPORT_EXPORT_DOWNLOAD_FIXTURE);
				},
			),
		);

		const result = await getReportExportDownload("export_1");

		expect(requestedPath).toBe(`${REPORTS_ENDPOINT}/exports/export_1/download`);
		expect(result).toEqual(REPORT_EXPORT_DOWNLOAD_FIXTURE);
	});

	test("deja pasar el error de axios de un 404", async () => {
		server.use(
			http.get(apiUrl(`${REPORTS_ENDPOINT}/catalog`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "No encontrado",
						errors: { code: "REPORT_NOT_FOUND" },
					},
					{ status: 404 },
				),
			),
		);

		const error = await getReportCatalog().catch((thrown: unknown) => thrown);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(404);
	});
});
