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
	ANALYTICS_OVERVIEW_FIXTURE,
	ANOMALIES_FIXTURE,
	CATEGORY_DISTRIBUTION_FIXTURE,
	COMPARISON_FIXTURE,
	MONTHLY_FLOW_FIXTURE,
	NET_WORTH_EVOLUTION_FIXTURE,
	SAVINGS_PROGRESS_FIXTURE,
} from "../utils/test-fixtures";
import {
	ANALYTICS_ENDPOINT,
	comparePeriods,
	getAnalyticsOverview,
	getCategoryDistribution,
	getMonthlyFlowSeries,
	getNetWorthEvolution,
	getSavingsProgress,
	getSpendingAnomalies,
} from "./analytics-service";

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

describe("analytics-service (S2)", () => {
	test("getAnalyticsOverview hace GET /analytics/overview con límites y moneda", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(ANALYTICS_OVERVIEW_FIXTURE);
			}),
		);

		const result = await getAnalyticsOverview({
			preset: "THIS_MONTH",
			recentLimit: 5,
			alertsLimit: 3,
			currency: "COP",
		});

		expect(requestedUrl?.pathname).toBe(`${ANALYTICS_ENDPOINT}/overview`);
		expect(requestedUrl?.searchParams.get("preset")).toBe("THIS_MONTH");
		expect(requestedUrl?.searchParams.get("recentLimit")).toBe("5");
		expect(requestedUrl?.searchParams.get("alertsLimit")).toBe("3");
		expect(requestedUrl?.searchParams.get("currency")).toBe("COP");
		expect(result).toEqual(ANALYTICS_OVERVIEW_FIXTURE);
	});

	test("getMonthlyFlowSeries hace GET /analytics/series/monthly-flow con el periodo", async () => {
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

		const result = await getMonthlyFlowSeries({
			preset: "CUSTOM",
			from: "2026-01-01",
			to: "2026-03-31",
		});

		expect(requestedUrl?.pathname).toBe(
			`${ANALYTICS_ENDPOINT}/series/monthly-flow`,
		);
		expect(requestedUrl?.searchParams.get("preset")).toBe("CUSTOM");
		expect(requestedUrl?.searchParams.get("from")).toBe("2026-01-01");
		expect(requestedUrl?.searchParams.get("to")).toBe("2026-03-31");
		expect(result).toEqual(MONTHLY_FLOW_FIXTURE);
	});

	test("getCategoryDistribution hace GET /analytics/series/category-distribution con type", async () => {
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

		const result = await getCategoryDistribution({
			preset: "THIS_MONTH",
			type: "INCOME",
		});

		expect(requestedUrl?.pathname).toBe(
			`${ANALYTICS_ENDPOINT}/series/category-distribution`,
		);
		expect(requestedUrl?.searchParams.get("preset")).toBe("THIS_MONTH");
		expect(requestedUrl?.searchParams.get("type")).toBe("INCOME");
		expect(result).toEqual(CATEGORY_DISTRIBUTION_FIXTURE);
	});

	test("getNetWorthEvolution hace GET /analytics/series/net-worth-evolution con granularidad", async () => {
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

		const result = await getNetWorthEvolution({
			preset: "CURRENT_YEAR",
			granularity: "WEEK",
		});

		expect(requestedUrl?.pathname).toBe(
			`${ANALYTICS_ENDPOINT}/series/net-worth-evolution`,
		);
		expect(requestedUrl?.searchParams.get("preset")).toBe("CURRENT_YEAR");
		expect(requestedUrl?.searchParams.get("granularity")).toBe("WEEK");
		expect(result).toEqual(NET_WORTH_EVOLUTION_FIXTURE);
	});

	test("getSavingsProgress hace GET /analytics/series/savings-progress", async () => {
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

		const result = await getSavingsProgress({ preset: "THIS_MONTH" });

		expect(requestedUrl?.pathname).toBe(
			`${ANALYTICS_ENDPOINT}/series/savings-progress`,
		);
		expect(requestedUrl?.searchParams.get("preset")).toBe("THIS_MONTH");
		expect(result).toEqual(SAVINGS_PROGRESS_FIXTURE);
	});

	test("comparePeriods hace GET /analytics/compare con mode", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/compare`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(COMPARISON_FIXTURE);
			}),
		);

		const result = await comparePeriods({
			preset: "THIS_MONTH",
			mode: "YEAR_OVER_YEAR",
		});

		expect(requestedUrl?.pathname).toBe(`${ANALYTICS_ENDPOINT}/compare`);
		expect(requestedUrl?.searchParams.get("preset")).toBe("THIS_MONTH");
		expect(requestedUrl?.searchParams.get("mode")).toBe("YEAR_OVER_YEAR");
		expect(result).toEqual(COMPARISON_FIXTURE);
	});

	test("getSpendingAnomalies hace GET /analytics/anomalies con configuración", async () => {
		let requestedUrl: URL | undefined;
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/anomalies`), ({ request }) => {
				requestedUrl = new URL(request.url);
				return success(ANOMALIES_FIXTURE);
			}),
		);

		const result = await getSpendingAnomalies({
			preset: "THIS_MONTH",
			stdDevMultiplier: 2,
			minSampleSize: 3,
			minRatioToMean: 1.5,
			baselineDays: 90,
			limit: 20,
			offset: 0,
		});

		expect(requestedUrl?.pathname).toBe(`${ANALYTICS_ENDPOINT}/anomalies`);
		expect(requestedUrl?.searchParams.get("stdDevMultiplier")).toBe("2");
		expect(requestedUrl?.searchParams.get("minSampleSize")).toBe("3");
		expect(requestedUrl?.searchParams.get("minRatioToMean")).toBe("1.5");
		expect(requestedUrl?.searchParams.get("baselineDays")).toBe("90");
		expect(requestedUrl?.searchParams.get("limit")).toBe("20");
		expect(requestedUrl?.searchParams.get("offset")).toBe("0");
		expect(result).toEqual(ANOMALIES_FIXTURE);
	});

	test("deja pasar el error de axios de un 403", async () => {
		server.use(
			http.get(apiUrl(`${ANALYTICS_ENDPOINT}/overview`), () =>
				HttpResponse.json(
					{ status: "error", data: null, message: "Prohibido" },
					{ status: 403 },
				),
			),
		);

		const error = await getAnalyticsOverview({ preset: "THIS_MONTH" }).catch(
			(thrown: unknown) => thrown,
		);

		if (!isAxiosError(error)) {
			throw new Error("El servicio debe rechazar con el error de axios.");
		}

		expect(error.response?.status).toBe(403);
	});
});
