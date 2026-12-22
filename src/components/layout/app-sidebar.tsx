"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BrandMark } from "@/src/components/ui";
import { classes } from "@/src/components/ui/classes";
import { useCurrentUser } from "@/src/hooks/use-user";
import { ROLE } from "@/src/utils/constants";
import { getInitialFromName } from "@/src/utils/getInitialFromName";

import {
	type AppNavItem,
	FOOTER_NAV_ITEM,
	findNavItem,
	PRIMARY_NAV_ITEMS,
} from "./nav-items";

const NAV_ITEM_BASE =
	"relative flex items-center gap-[10px] rounded-input px-[10px] py-2 text-[13.5px] leading-5 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)]";

const ACTIVE_NAV_ITEM =
	"bg-surface-2 font-medium text-text-1 before:absolute before:inset-y-[7px] before:-left-3 before:w-[2px] before:rounded-r-[2px] before:bg-accent";

const IDLE_NAV_ITEM = "text-text-2 hover:bg-surface-1 hover:text-text-1";

function NavLink({
	item,
	active,
	onNavigate,
}: {
	item: AppNavItem;
	active: boolean;
	onNavigate: () => void;
}) {
	const Icon = item.icon;

	return (
		<Link
			href={item.href}
			aria-current={active ? "page" : undefined}
			onClick={onNavigate}
			className={classes(
				NAV_ITEM_BASE,
				active ? ACTIVE_NAV_ITEM : IDLE_NAV_ITEM,
			)}
		>
			<Icon
				size={16}
				strokeWidth={1.5}
				aria-hidden="true"
				className={classes(
					"shrink-0",
					active ? "text-accent opacity-100" : "opacity-85",
				)}
			/>
			{item.label}
		</Link>
	);
}

/**
 * Sidebar de la app principal: marca, navegación de features y pie con Ajustes
 * y usuario. En escritorio ocupa una columna fija de 248 px; por debajo de
 * `lg` es un panel deslizable que abre el botón de menú del header.
 */
export function AppSidebar({
	open,
	onNavigate,
}: {
	open: boolean;
	onNavigate: () => void;
}) {
	const pathname = usePathname();
	const activeItem = findNavItem(pathname);

	const { data: user } = useCurrentUser();
	const userName = user?.user.displayName ?? "Usuario";
	const name = getInitialFromName(user?.user.displayName);
	const role = ROLE[user?.workspace?.role ?? "MEMBER"] ?? "Miembro";

	return (
		<aside
			id="app-sidebar"
			aria-label="Navegación principal"
			className={classes(
				"fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-border bg-sidebar px-s-3 pb-[14px] pt-[18px] transition-transform duration-200 ease-[var(--ease-standard)] lg:visible lg:static lg:z-auto lg:translate-x-0 lg:transition-none",
				open ? "translate-x-0" : "-translate-x-full max-lg:invisible",
			)}
		>
			<div className="flex items-center gap-[10px] px-s-2 pb-[18px] pt-1">
				<BrandMark size={24} />
				<div>
					<div className="text-card font-semibold tracking-[-0.02em] text-text-1">
						Finance<span className="font-medium text-text-3">OS</span>
					</div>
					<div className="mt-px text-[11.5px] leading-[1.3] text-text-3">
						Finanzas personales
					</div>
				</div>
			</div>

			<nav className="grid gap-px">
				{PRIMARY_NAV_ITEMS.map((item) => (
					<NavLink
						key={item.href}
						item={item}
						active={activeItem?.href === item.href}
						onNavigate={onNavigate}
					/>
				))}
			</nav>

			<div className="mt-auto grid gap-0.5 pt-[14px]">
				<div role="presentation" className="mx-s-2 my-s-3 h-px bg-border" />
				<NavLink
					item={FOOTER_NAV_ITEM}
					active={activeItem?.href === FOOTER_NAV_ITEM.href}
					onNavigate={onNavigate}
				/>
				<div className="mt-1.5 flex items-center gap-[10px] border-t border-border px-s-2 pb-1 pt-2">
					<span
						aria-hidden="true"
						className="grid size-7 flex-none place-items-center rounded-full border border-border bg-surface-2 text-[11px] font-semibold text-text-2"
					>
						{name}
					</span>
					<div>
						<div className="text-[12.5px] leading-[1.3] text-text-1">
							{userName}
						</div>
						<div className="text-[11px] text-text-3">{role}</div>
					</div>
				</div>
			</div>
		</aside>
	);
}
