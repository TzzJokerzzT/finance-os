"use client";

import { Avatar as HeroAvatar } from "@heroui/react";

import { getInitialFromName } from "@/src/utils/getInitialFromName";

import { classes } from "./classes";

export type AvatarSize = "sm" | "md" | "lg";

const sizeClass: Record<AvatarSize, { avatar: string; fallback: string }> = {
	sm: { avatar: "size-7", fallback: "text-[11px]" },
	md: { avatar: "size-9", fallback: "text-micro" },
	lg: { avatar: "size-12", fallback: "text-small" },
};

export interface AvatarProps {
	/** Nombre del usuario: base de las iniciales y del nombre accesible. */
	name: string;
	src?: string | null;
	alt?: string;
	size?: AvatarSize;
	/** Acción al hacer clic; con ella el avatar pasa a ser un botón. */
	onClick?: () => void;
	/** Nombre accesible del botón; por defecto, el del usuario. */
	label?: string;
	className?: string;
}

/**
 * Avatar de usuario sobre HeroUI v3 (`Avatar` + `Avatar.Image` +
 * `Avatar.Fallback`), con las iniciales del nombre como respaldo.
 *
 * - Sin `onClick` es decorativo/no interactivo.
 * - Con `onClick` se envuelve en un `<button>` redondo con hover (anillo de
 *   acento) y foco visible global.
 */
export function Avatar({
	name,
	src,
	alt,
	size = "sm",
	onClick,
	label,
	className,
}: AvatarProps) {
	const initials = getInitialFromName(name) || "?";
	const sizes = sizeClass[size];

	const avatar = (
		<HeroAvatar
			className={classes(
				"rounded-full border border-border bg-surface-2 text-text-2",
				sizes.avatar,
				className,
			)}
		>
			{src ? <HeroAvatar.Image alt={alt ?? name} src={src} /> : null}
			<HeroAvatar.Fallback
				className={classes(
					"rounded-full bg-surface-2 font-semibold text-text-2",
					sizes.fallback,
				)}
			>
				{initials}
			</HeroAvatar.Fallback>
		</HeroAvatar>
	);

	if (!onClick) {
		return avatar;
	}

	return (
		<button
			type="button"
			aria-label={label ?? name}
			onClick={onClick}
			className="inline-flex shrink-0 cursor-pointer rounded-full transition-shadow duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:ring-2 hover:ring-accent/40 hover:ring-offset-2 hover:ring-offset-app focus-visible:ring-0"
		>
			{avatar}
		</button>
	);
}
