import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { PeriodProvider } from "@/src/features/analytics/period/period-context";
import { ThemeProvider } from "@/src/lib/theme";
import { renderWithProviders } from "@/src/test/render";

import { AppShell } from "./app-shell";

const pathnameMock = vi.hoisted(() => ({ current: "/dashboard" }));

vi.mock("next/navigation", () => ({
	usePathname: () => pathnameMock.current,
	useSearchParams: () => new URLSearchParams(),
	useRouter: () => ({
		replace: vi.fn(),
		push: vi.fn(),
		refresh: vi.fn(),
		prefetch: vi.fn(),
	}),
}));

const NAV_LINKS: readonly [label: string, href: string][] = [
	["Panel", "/dashboard"],
	["Cuentas", "/dashboard/cuentas"],
	["Movimientos", "/dashboard/movimientos"],
	["Presupuestos", "/dashboard/presupuestos"],
	["Deudas y créditos", "/dashboard/deudas"],
	["Metas de ahorro", "/dashboard/metas"],
	["Analítica", "/dashboard/analitica"],
	["Consultas", "/dashboard/consultas"],
	["Reportes", "/dashboard/reportes"],
	["Ajustes", "/dashboard/ajustes"],
];

function stubMatchMedia(): void {
	Object.defineProperty(window, "matchMedia", {
		writable: true,
		configurable: true,
		value: vi.fn().mockImplementation((query: string) => ({
			matches: false,
			media: query,
			onchange: null,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			addListener: vi.fn(),
			removeListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})),
	});
}

function renderShell() {
	return renderWithProviders(
		<ThemeProvider>
			<PeriodProvider>
				<AppShell>
					<p>Contenido de la ruta</p>
				</AppShell>
			</PeriodProvider>
		</ThemeProvider>,
	);
}

beforeEach(() => {
	pathnameMock.current = "/dashboard";
	stubMatchMedia();
});

describe("AppShell", () => {
	test("el sidebar enlaza las rutas de todas las features del diseño", () => {
		renderShell();

		const sidebar = screen.getByRole("complementary", {
			name: "Navegación principal",
		});

		for (const [label, href] of NAV_LINKS) {
			const link = within(sidebar).getByRole("link", { name: label });

			expect(link).toHaveAttribute("href", href);
		}
	});

	test("marca con aria-current solo la sección activa", () => {
		pathnameMock.current = "/dashboard/cuentas";
		renderShell();

		const sidebar = screen.getByRole("complementary", {
			name: "Navegación principal",
		});

		expect(
			within(sidebar).getByRole("link", { name: "Cuentas" }),
		).toHaveAttribute("aria-current", "page");
		expect(
			within(sidebar).getByRole("link", { name: "Panel" }),
		).not.toHaveAttribute("aria-current");
	});

	test("el header muestra título, migas, búsqueda, periodo y acciones", () => {
		renderShell();

		const header = screen.getByRole("banner");

		expect(
			within(header).getByRole("heading", { level: 1, name: "Panel" }),
		).toBeInTheDocument();
		expect(
			within(header).getByText("Resumen de noviembre"),
		).toBeInTheDocument();

		expect(
			within(header).getByRole("searchbox", { name: "Buscar movimientos" }),
		).toHaveAttribute("placeholder", "Buscar movimientos");

		const period = within(header).getByRole("button", { name: /Periodo/ });
		expect(period).toHaveTextContent("Este mes");

		expect(
			within(header).getByRole("button", { name: "Notificaciones" }),
		).toBeInTheDocument();
		expect(
			within(header).getByRole("button", { name: "Cuenta de Usuario" }),
		).toBeInTheDocument();
		for (const themeLabel of ["Claro", "Oscuro", "Sistema"]) {
			expect(
				within(header).getByRole("button", { name: themeLabel }),
			).toBeInTheDocument();
		}

		expect(screen.getByText("Contenido de la ruta")).toBeInTheDocument();
	});

	test("el título del header sigue la ruta activa", () => {
		pathnameMock.current = "/dashboard/presupuestos";
		renderShell();

		expect(
			screen.getByRole("heading", { level: 1, name: "Presupuestos" }),
		).toBeInTheDocument();
	});

	test("abre la navegación móvil, la cierra al navegar y con el fondo", () => {
		renderShell();

		const toggle = screen.getByRole("button", {
			name: "Menú de navegación",
		});
		expect(toggle).toHaveAttribute("aria-expanded", "false");

		fireEvent.click(toggle);
		expect(toggle).toHaveAttribute("aria-expanded", "true");

		fireEvent.click(screen.getByRole("button", { name: "Cerrar navegación" }));
		expect(toggle).toHaveAttribute("aria-expanded", "false");

		fireEvent.click(toggle);
		fireEvent.click(
			within(
				screen.getByRole("complementary", {
					name: "Navegación principal",
				}),
			).getByRole("link", { name: "Reportes" }),
		);
		expect(toggle).toHaveAttribute("aria-expanded", "false");
	});
});
