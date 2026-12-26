// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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
import { createTestQueryClient } from "@/src/test/render";

import { REPORTS_ENDPOINT } from "../services/report-service";
import {
	ANNUAL_EXPORT_CREATED_FIXTURE,
	REPORT_EXPORT_CREATED_FIXTURE,
	REPORT_PREVIEW_FIXTURE,
} from "../utils/test-fixtures";
import type { ReportApiError } from "../utils/types";
import { useExportAnnualReport } from "./use-export-annual-report";
import { useExportReport } from "./use-export-report";
import { useReportCatalog } from "./use-report-catalog";
import { useReportPreview } from "./use-report-preview";

function success<T>(data: T, message = "Ok", status = 200) {
	return HttpResponse.json({ status: "success", data, message }, { status });
}

function renderHookWithClient<T>(callback: () => T) {
	const queryClient = createTestQueryClient();
	const hook = renderHook(callback, {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});

	return { ...hook, queryClient };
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

describe("useReportCatalog", () => {
	test("consulta el catálogo y normaliza el error en español", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(`${REPORTS_ENDPOINT}/catalog`), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Error",
						errors: { code: "OBJECT_STORAGE_NOT_CONFIGURED" },
					},
					{ status: 503 },
				);
			}),
		);

		const { result } = renderHookWithClient(() => useReportCatalog());

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error?.message).toBe(
			"El almacenamiento de archivos no está disponible.",
		);
		expect(attempts).toBe(1);
	});
});

describe("useReportPreview", () => {
	test("hace POST preview con el payload y no consulta si está deshabilitado", async () => {
		let bodies: unknown[] = [];

		server.use(
			http.post(apiUrl(`${REPORTS_ENDPOINT}/preview`), async ({ request }) => {
				bodies.push(await request.json());
				return success(REPORT_PREVIEW_FIXTURE);
			}),
		);

		const payload = {
			reportType: "TRANSACTIONS" as const,
			filters: { preset: "THIS_MONTH" as const },
		};
		const { result, rerender } = renderHookWithClient(() =>
			useReportPreview(payload),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(bodies).toEqual([payload]);

		bodies = [];
		rerender();
		const disabled = renderHookWithClient(() => useReportPreview(null));

		expect(disabled.result.current.fetchStatus).toBe("idle");
		expect(bodies).toHaveLength(0);
	});
});

describe("useExportReport", () => {
	test("exporta con POST /reports/export, invalida exportaciones y mapea errores", async () => {
		const bodies: unknown[] = [];
		let fail = false;

		server.use(
			http.post(apiUrl(`${REPORTS_ENDPOINT}/export`), async ({ request }) => {
				bodies.push(await request.json());

				if (fail) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "Error",
							errors: { code: "REPORT_ROW_LIMIT_EXCEEDED" },
						},
						{ status: 422 },
					);
				}

				return success(REPORT_EXPORT_CREATED_FIXTURE, "Reporte generado", 201);
			}),
		);

		const { result, queryClient } = renderHookWithClient(() =>
			useExportReport(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({
				reportType: "TRANSACTIONS",
				format: "XLSX",
				filters: { preset: "THIS_MONTH" },
			});
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(bodies).toEqual([
			{
				reportType: "TRANSACTIONS",
				format: "XLSX",
				filters: { preset: "THIS_MONTH" },
			},
		]);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ["reports", "exports"],
		});
		expect(result.current.data).toEqual(REPORT_EXPORT_CREATED_FIXTURE);

		fail = true;
		act(() => {
			result.current.mutate({
				reportType: "TRANSACTIONS",
				format: "PDF",
				filters: { preset: "THIS_MONTH" },
			});
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect((result.current.error as ReportApiError).message).toBe(
			"El reporte supera el límite máximo de filas permitido. Reduce el rango o aplica más filtros.",
		);
	});
});

describe("useExportAnnualReport", () => {
	test("exporta el anual con POST /reports/annual/export y mapea año futuro", async () => {
		const bodies: unknown[] = [];

		server.use(
			http.post(
				apiUrl(`${REPORTS_ENDPOINT}/annual/export`),
				async ({ request }) => {
					const body = (await request.json()) as { year: number };
					bodies.push(body);

					if (body.year === 2200) {
						return HttpResponse.json(
							{
								status: "error",
								data: null,
								message: "Error",
								errors: { code: "REPORT_FUTURE_YEAR_NOT_ALLOWED" },
							},
							{ status: 422 },
						);
					}

					return success(
						ANNUAL_EXPORT_CREATED_FIXTURE,
						"Reporte anual generado",
						201,
					);
				},
			),
		);

		const { result, queryClient } = renderHookWithClient(() =>
			useExportAnnualReport(),
		);
		const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

		act(() => {
			result.current.mutate({ year: 2025, format: "PDF" });
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(bodies).toEqual([{ year: 2025, format: "PDF" }]);
		expect(invalidateSpy).toHaveBeenCalledWith({
			queryKey: ["reports", "exports"],
		});

		act(() => {
			result.current.mutate({ year: 2200, format: "XLSX" });
		});

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect((result.current.error as ReportApiError).message).toBe(
			"No es posible generar un reporte anual para un año futuro.",
		);
	});
});
