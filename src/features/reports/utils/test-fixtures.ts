import type {
	ReportCatalogEntry,
	ReportCatalogView,
	ReportExportCreatedView,
	ReportExportDownloadView,
	ReportPreviewView,
} from "./types";

export const REPORT_LIMITS_FIXTURE = {
	maxRows: 50000,
	maxRangeDays: 366,
	retentionDays: 90,
	presignedUrlTtlSeconds: 600,
} as const;

const CATALOG_ENTRIES: ReportCatalogEntry[] = [
	{
		type: "TRANSACTIONS",
		slug: "historial-transacciones",
		name: "Historial de transacciones",
		description:
			"Listado detallado de movimientos contabilizados con filtros por fechas, cuentas, categorías, tipos y moneda.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: [
			"preset",
			"from",
			"to",
			"currency",
			"accountIds",
			"categoryIds",
			"transactionTypes",
		],
		requiresPeriod: true,
		requiresYear: false,
		columns: [],
	},
	{
		type: "INCOME_EXPENSES",
		slug: "ingresos-y-gastos",
		name: "Ingresos y gastos",
		description: "Resumen de flujo operativo agrupado por categoría y moneda.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: [
			"preset",
			"from",
			"to",
			"currency",
			"accountIds",
			"categoryIds",
		],
		requiresPeriod: true,
		requiresYear: false,
		columns: [],
	},
	{
		type: "BALANCES",
		slug: "saldos-y-patrimonio",
		name: "Saldos de cuentas y patrimonio neto",
		description: "Saldos por cuenta y consolidado por moneda.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: ["asOf", "currency", "accountIds", "includeInactive"],
		requiresPeriod: false,
		requiresYear: false,
		columns: [],
	},
	{
		type: "FINANCIAL_SUMMARY",
		slug: "resumen-financiero",
		name: "Resumen financiero",
		description: "Estado consolidado de KPIs del periodo por moneda.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: ["preset", "from", "to", "currency"],
		requiresPeriod: true,
		requiresYear: false,
		columns: [],
	},
	{
		type: "DEBTS",
		slug: "historial-deudas",
		name: "Historial de deudas y pagos",
		description: "Detalle de deudas registradas y pagos realizados.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: ["from", "to", "currency", "debtId", "debtStatus"],
		requiresPeriod: false,
		requiresYear: false,
		columns: [],
	},
	{
		type: "DEBT_AMORTIZATION",
		slug: "amortizacion-deudas",
		name: "Cronograma de amortización",
		description: "Tabla cuota a cuota de capital, intereses y saldo insoluto.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: ["debtId", "currency", "debtStatus"],
		requiresPeriod: false,
		requiresYear: false,
		columns: [],
	},
	{
		type: "SAVINGS_GOALS",
		slug: "metas-de-ahorro",
		name: "Metas de ahorro",
		description: "Avance consolidado de metas de ahorro.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: ["from", "to", "currency", "goalStatus"],
		requiresPeriod: false,
		requiresYear: false,
		columns: [],
	},
	{
		type: "ANNUAL_CONSOLIDATED",
		slug: "reporte-anual",
		name: "Reporte anual consolidado",
		description: "Consolidado mes a mes del año calendario.",
		supportedFormats: ["XLSX", "PDF"],
		allowedFilters: ["year", "currency"],
		requiresPeriod: false,
		requiresYear: true,
		columns: [],
	},
];

export const REPORT_CATALOG_FIXTURE: ReportCatalogView = {
	limits: REPORT_LIMITS_FIXTURE,
	reports: CATALOG_ENTRIES,
};

export const REPORT_PREVIEW_FIXTURE: ReportPreviewView = {
	reportType: "TRANSACTIONS",
	title: "Historial de transacciones",
	period: {
		from: "2026-11-01T00:00:00.000Z",
		to: "2026-11-30T23:59:59.999Z",
		fromLocalDate: "2026-11-01",
		toLocalDate: "2026-11-30",
		label: "2026-11-01 a 2026-11-30",
	},
	asOf: null,
	year: null,
	appliedFilters: [
		{ key: "period", label: "Periodo", value: "2026-11-01 a 2026-11-30" },
	],
	rowCount: 8,
	maxRows: 50000,
	exceedsLimit: false,
	limitMessage: null,
	totalsByCurrency: [
		{
			currency: "COP",
			metrics: {
				income: 5000000,
				expenses: 2000000,
				netFlow: 3000000,
			},
		},
	],
	sections: [
		{
			key: "Transacciones",
			title: "Detalle de transacciones",
			rowCount: 2,
			columns: [
				{ key: "description", header: "Descripción", type: "text" },
				{
					key: "currency",
					header: "Moneda",
					type: "text",
				},
				{
					key: "amountMinor",
					header: "Monto",
					type: "money",
					currencyKey: "currency",
					align: "right",
				},
			],
			sampleRows: [
				{
					description: "Nómina noviembre",
					currency: "COP",
					amountMinor: 5000000,
				},
				{
					description: "Arriendo apartamento",
					currency: "COP",
					amountMinor: -1800000,
				},
			],
		},
	],
};

export const REPORT_EXPORT_CREATED_FIXTURE: ReportExportCreatedView = {
	id: "export_1",
	reportType: "TRANSACTIONS",
	format: "XLSX",
	status: "READY",
	filename:
		"financeos-historial-transacciones-2026-11-01_a_2026-11-30-20261128-101010.xlsx",
	contentType:
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	sizeBytes: 2048,
	rowCount: 8,
	filters: { preset: "THIS_MONTH" },
	summary: {
		rowCount: 8,
		totalsByCurrency: REPORT_PREVIEW_FIXTURE.totalsByCurrency as never,
	},
	periodFrom: "2026-11-01T00:00:00.000Z",
	periodTo: "2026-11-30T23:59:59.999Z",
	year: null,
	regeneratedFromId: null,
	createdBy: {
		id: "user_1",
		displayName: "Ana Pérez",
		email: "ana@financeos.invalid",
	},
	expiresAt: "2027-02-26T10:10:10.000Z",
	createdAt: "2026-11-28T10:10:10.000Z",
	canDownload: true,
	canRegenerate: true,
	downloadUrl:
		"https://storage.financeos.invalid/reports/export_1.xlsx?token=abc123",
	downloadUrlExpiresAt: "2026-11-28T10:20:10.000Z",
};

export const ANNUAL_EXPORT_CREATED_FIXTURE: ReportExportCreatedView = {
	...REPORT_EXPORT_CREATED_FIXTURE,
	id: "export_annual_1",
	reportType: "ANNUAL_CONSOLIDATED",
	format: "PDF",
	filename: "financeos-reporte-anual-2025-20261128-101010.pdf",
	contentType: "application/pdf",
	sizeBytes: 4096,
	year: 2025,
	filters: { year: 2025 },
	downloadUrl:
		"https://storage.financeos.invalid/reports/export_annual_1.pdf?token=xyz789",
};

export const REPORT_EXPORT_DOWNLOAD_FIXTURE: ReportExportDownloadView = {
	exportId: "export_1",
	filename: REPORT_EXPORT_CREATED_FIXTURE.filename,
	contentType: REPORT_EXPORT_CREATED_FIXTURE.contentType,
	sizeBytes: REPORT_EXPORT_CREATED_FIXTURE.sizeBytes,
	downloadUrl: REPORT_EXPORT_CREATED_FIXTURE.downloadUrl,
	downloadUrlExpiresAt: REPORT_EXPORT_CREATED_FIXTURE.downloadUrlExpiresAt,
};
