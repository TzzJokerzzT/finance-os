"use client";

import { usePathname, useRouter } from "next/navigation";
import { Dropdown, Label } from "@heroui/react";
import { Bell, Menu, Search, X } from "lucide-react";

import { Avatar, Button, Select, ThemeSwitch } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { useLogout } from "@/src/hooks/use-logout";
import { useCurrentUser } from "@/src/hooks/use-user";

import { findNavItem } from "./nav-items";

const PERIOD_OPTIONS = [
	{ id: 0, value: "month", label: "Este mes" },
	{ id: 1, value: "prev", label: "Mes anterior" },
	{ id: 2, value: "year", label: "Este año" },
	{ id: 3, value: "custom", label: "Rango personalizado" },
] as const;

const ICON_BUTTON =
	"grid size-8 place-items-center rounded-input border border-transparent text-text-2 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-surface-1 hover:text-text-1";

/**
 * Header de la app principal: título y migas de la sección activa a la
 * izquierda; búsqueda, periodo, notificaciones, tema y cuenta a la derecha.
 * El botón de menú solo aparece por debajo de `lg`, donde el sidebar es un
 * panel deslizable.
 */
export function AppHeader({
	menuOpen,
	onToggleMenu,
}: {
	menuOpen: boolean;
	onToggleMenu: () => void;
}) {
	const router = useRouter();
	const pathname = usePathname();
	const current = findNavItem(pathname);

	const { data: user } = useCurrentUser();

	const userName = user?.user.displayName ?? "Usuario";

	const logout = useLogout();

	const handlerLogout = () => {
		logout.mutate(undefined, {
			onSuccess: () => {
				router.replace("/login");
			},
			onError: () => {
				showToast("No pudimos cerrar la sesión. Inténtalo de nuevo.", "error");
			},
		});
	};

	return (
		<header className="sticky top-0 z-20 flex h-16 flex-none items-center gap-s-4 border-b border-border bg-app px-s-5 lg:px-s-7">
			<button
				type="button"
				aria-label="Menú de navegación"
				aria-expanded={menuOpen}
				aria-controls="app-sidebar"
				onClick={onToggleMenu}
				className={`${ICON_BUTTON} lg:hidden`}
			>
				<Menu size={16} strokeWidth={1.5} aria-hidden="true" />
			</button>

			<div className="min-w-0">
				<h1 className="truncate text-card tracking-[-0.012em] text-text-1">
					{current?.label ?? "FinanceOS"}
				</h1>
				{current?.subtitle ? (
					<div className="truncate text-[11.5px] leading-4 text-text-3">
						{current.subtitle}
					</div>
				) : null}
			</div>

			<div className="ml-auto flex items-center gap-[10px]">
				<search className="hidden h-8 w-56 items-center gap-2 rounded-input border border-border bg-input-bg px-[10px] text-text-3 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:border-border-strong focus-within:border-accent md:flex">
					<Search
						size={13}
						strokeWidth={1.6}
						aria-hidden="true"
						className="shrink-0"
					/>
					<label htmlFor="app-search" className="sr-only">
						Buscar movimientos
					</label>
					<input
						id="app-search"
						type="search"
						placeholder="Buscar movimientos"
						autoComplete="off"
						className="min-w-0 flex-1 bg-transparent p-0 text-[12.5px] text-text-1 placeholder:text-text-3 focus:outline-none"
					/>
					<kbd className="ml-auto shrink-0 rounded-[4px] border border-border px-[5px] py-px text-[10.5px] text-text-3">
						⌘K
					</kbd>
				</search>

				<div className="w-52 relative hidden sm:block">
					<Select
						aria-label="Periodo"
						placeholder="Selecciona un periodo"
						defaultValue={0}
						className="text-[12.5px] text-text-1 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:border-border-strong"
						options={PERIOD_OPTIONS}
					/>
				</div>

				<Button
					tone="ghost"
					isIconOnly
					aria-label="Notificaciones"
					className={`${ICON_BUTTON} relative`}
				>
					<Bell size={16} strokeWidth={1.5} aria-hidden="true" />
					<span
						aria-hidden="true"
						className="absolute right-[7px] top-[7px] size-1.5 rounded-full bg-accent"
					/>
				</Button>

				<ThemeSwitch />

				<Dropdown>
					<Button
						tone="ghost"
						className="flex flex-wrap gap-3"
						size="sm"
						aria-label={`Cuenta de ${userName}`}
					>
						<Avatar
							name={userName}
							// src={user?.user.photoURL ?? undefined}
							alt={user?.user.displayName ?? "Usuario"}
							aria-label={`Cuenta de ${userName}`}
							size="sm"
						/>
						<p className="text-[11px] font-semibold text-text-2">Menu</p>
					</Button>
					<Dropdown.Popover className="max-w-[290px]">
						<Dropdown.Menu>
							<Dropdown.Item onClick={handlerLogout}>
								<X size={14} strokeWidth={1.5} aria-hidden="true" />
								<Label>Cerrar Sesión</Label>
							</Dropdown.Item>
						</Dropdown.Menu>
					</Dropdown.Popover>
				</Dropdown>
			</div>
		</header>
	);
}
