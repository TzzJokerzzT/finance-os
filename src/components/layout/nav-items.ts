import {
	ArrowLeftRight,
	ChartColumn,
	Clock,
	FileText,
	HandCoins,
	LayoutGrid,
	type LucideIcon,
	MessageSquare,
	Settings,
	Target,
	Wallet,
} from "lucide-react";

/**
 * Sección de navegación principal. Las rutas cuelgan de `/dashboard` para que
 * todas las features compartan el layout con header y sidebar.
 */
export interface AppNavItem {
	href: string;
	label: string;
	icon: LucideIcon;
	/** Línea de migas que muestra el header; solo cuando el diseño la define. */
	subtitle?: string;
}

export const PRIMARY_NAV_ITEMS: readonly AppNavItem[] = [
	{
		href: "/dashboard",
		label: "Panel",
		icon: LayoutGrid,
		subtitle: "Resumen de noviembre",
	},
	{ href: "/dashboard/cuentas", label: "Cuentas", icon: Wallet },
	{
		href: "/dashboard/movimientos",
		label: "Movimientos",
		icon: ArrowLeftRight,
	},
	{
		href: "/dashboard/presupuestos",
		label: "Presupuestos",
		icon: Clock,
	},
	{
		href: "/dashboard/deudas",
		label: "Deudas y créditos",
		icon: HandCoins,
	},
	{ href: "/dashboard/metas", label: "Metas de ahorro", icon: Target },
	{ href: "/dashboard/analitica", label: "Analítica", icon: ChartColumn },
	{ href: "/dashboard/consultas", label: "Consultas", icon: MessageSquare },
	{ href: "/dashboard/reportes", label: "Reportes", icon: FileText },
];

export const FOOTER_NAV_ITEM: AppNavItem = {
	href: "/dashboard/ajustes",
	label: "Ajustes",
	icon: Settings,
};

export const APP_NAV_ITEMS: readonly AppNavItem[] = [
	...PRIMARY_NAV_ITEMS,
	FOOTER_NAV_ITEM,
];

/**
 * Sección que corresponde a una ruta: gana el `href` más específico, así
 * `/dashboard/cuentas` no se confunde con `/dashboard`.
 */
export function findNavItem(pathname: string): AppNavItem | undefined {
	return [...APP_NAV_ITEMS]
		.sort((a, b) => b.href.length - a.href.length)
		.find(
			(item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
		);
}
