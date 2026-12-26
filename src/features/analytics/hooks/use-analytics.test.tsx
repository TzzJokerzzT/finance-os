// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { waitFor } from "@testing-library/react";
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

import { ANALYTICS_ENDPOINT } from "../services/analytics-service";
import {
	ANALYTICS_OVERVIEW_FIXTURE,
	ANOMALIES_FIXTURE,
	CATEGORY_DISTRIBUTION_FIXTURE,
	COMPARISON_FIXTURE,
	MONTHLY_FLOW_FIXTURE,
	NET_WORTH_EVOLUTION_FIXTURE,
	SAVINGS_PROGRESS_FIXTURE,
} from "../utils/test-fixtures";
import { renderHookWithQueryClient } from "./test-harness";
import {
	ANALYTICS_QUERY_KEY,
	useAnalyticsOverview,
	useCategoryDistribution,
	useComparePeriods,
	useMonthlyFlowSeries,
	useNetWorthEvolution,
	useSavingsProgress,
	useSpendingAnomalies,
} from "./use-analytics";

function success<T>(data: T) {
	return HttpResponse.json({
		status: "success",
		data,
		message: "Operación exitosa",
	});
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

describe("hooks de analítica (S2, S6)", () => {
	test("el prefijo de caché es analytics", () => {
		expect(ANALYTICS_QUERY_KEY).toEqual(["analytics"]);
	});

	test("useAnalyticsOverview deriva el periodo con toAnalyticsQuery", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(ANALYTICS_OVERVIEW_FIXTURE);
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useAnalyticsOverview(
				{ preset: "CUSTOM", from: "2026-01-01", to: "2026-03-31" },
				{ recentLimit: 5, alertsLimit: 4 },
			),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(ANALYTICS_OVERVIEW_FIXTURE);
		expect(requestedUrl?.searchParams.get("preset")).toBe("CUSTOM");
		expect(requestedUrl?.searchParams.get("from")).toBe("2026-01-01");
		expect(requestedUrl?.searchParams.get("to")).toBe("2026-03-31");
		expect(requestedUrl?.searchParams.get("recentLimit")).toBe("5");
		expect(requestedUrl?.searchParams.get("alertsLimit")).toBe("4");
	});

	test("useMonthlyFlowSeries consulta el periodo seleccionado", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(
				apiUrl(`${ANALYTICS_ENDPOINT}/series/monthly-flow`),
				({ request }) => {
					requestedUrl = new URL(request.url);
					return success(MONTHLY_FLOW_FIXTURE);
				},
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useMonthlyFlowSeries({ preset: "LAST_MONTH" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(MONTHLY_FLOW_FIXTURE);
		expect(requestedUrl?.searchParams.get("preset")).toBe("LAST_MONTH");
		expect(requestedUrl?.searchParams.has("from")).toBe(false);
	});

	test("useCategoryDistribution envía type y periodo", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(
				apiUrl(`${ANALYTICS_ENDPOINT}/series/category-distribution`),
				({ request }) => {
					requestedUrl = new URL(request.url);
					return success(CATEGORY_DISTRIBUTION_FIXTURE);
				},
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useCategoryDistribution({ preset: "THIS_MONTH" }, { type: "INCOME" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(CATEGORY_DISTRIBUTION_FIXTURE);
		expect(requestedUrl?.searchParams.get("preset")).toBe("THIS_MONTH");
		expect(requestedUrl?.searchParams.get("type")).toBe("INCOME");
	});

	test("useNetWorthEvolution envía la granularidad elegida", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(
				apiUrl(`${ANALYTICS_ENDPOINT}/series/net-worth-evolution`),
				({ request }) => {
					requestedUrl = new URL(request.url);
					return success(NET_WORTH_EVOLUTION_FIXTURE);
				},
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useNetWorthEvolution({ preset: "THIS_MONTH" }, { granularity: "WEEK" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(NET_WORTH_EVOLUTION_FIXTURE);
		expect(requestedUrl?.searchParams.get("granularity")).toBe("WEEK");
	});

	test("useSavingsProgress consulta el progreso de ahorro", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(
				apiUrl(`${ANALYTICS_ENDPOINT}/series/savings-progress`),
				({ request }) => {
					requestedUrl = new URL(request.url);
					return success(SAVINGS_PROGRESS_FIXTURE);
				},
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useSavingsProgress({ preset: "CURRENT_YEAR" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(SAVINGS_PROGRESS_FIXTURE);
		expect(requestedUrl?.searchParams.get("preset")).toBe("CURRENT_YEAR");
	});

	test("useComparePeriods envía el modo de comparación", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/compare`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(COMPARISON_FIXTURE);
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useComparePeriods({ preset: "THIS_MONTH" }, { mode: "MONTH_OVER_MONTH" }),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(COMPARISON_FIXTURE);
		expect(requestedUrl?.searchParams.get("mode")).toBe("MONTH_OVER_MONTH");
	});

	test("useSpendingAnomalies envía la configuración visible", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/anomalies`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(ANOMALIES_FIXTURE);
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useSpendingAnomalies(
				{ preset: "THIS_MONTH" },
				{
					stdDevMultiplier: 2.5,
					minSampleSize: 4,
					minRatioToMean: 1.8,
					baselineDays: 120,
				},
			),
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(result.current.data).toEqual(ANOMALIES_FIXTURE);
		expect(requestedUrl?.searchParams.get("stdDevMultiplier")).toBe("2.5");
		expect(requestedUrl?.searchParams.get("minSampleSize")).toBe("4");
		expect(requestedUrl?.searchParams.get("minRatioToMean")).toBe("1.8");
		expect(requestedUrl?.searchParams.get("baselineDays")).toBe("120");
	});

	test("normaliza INVALID_PERIOD_RANGE en español sin reintentar", async () => {
		let attempts = 0;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/series/monthly-flow`), () => {
				attempts += 1;
				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "INVALID_PERIOD_RANGE", fields: null },
					},
					{ status: 400 },
				);
			}),
		);

		const { result } = renderHookWithQueryClient(() =>
			useMonthlyFlowSeries({ preset: "TODAY" }),
		);

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "El periodo o rango de fechas indicado no es válido.",
		});
		expect(attempts).toBe(1);
	});

	test("normaliza INVALID_ANALYTICS_QUERY en español", async () => {
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/anomalies`), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "",
						errors: { code: "INVALID_ANALYTICS_QUERY", fields: null },
					},
					{ status: 400 },
				),
			),
		);

		const { result } = renderHookWithQueryClient(() =>
			useSpendingAnomalies({ preset: "THIS_MONTH" }),
		);

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toEqual({
			fieldErrors: {},
			message: "Los parámetros de consulta analítica no son válidos.",
		});
	});
});
