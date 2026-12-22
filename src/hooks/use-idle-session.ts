"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Tiempo máximo de inactividad antes de cerrar la sesión. */
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

/** Antelación con la que se muestra el aviso antes de cerrar la sesión. */
export const IDLE_WARNING_MS = 2 * 60 * 1000;

/** Clave donde se guarda el deadline absoluto para sobrevivir recargas. */
export const IDLE_STORAGE_KEY = "financeos-session-idle-deadline";

const IDLE_TICK_MS = 1_000;
const IDLE_ACTIVITY_THROTTLE_MS = 5_000;
const ACTIVITY_EVENTS = [
	"pointerdown",
	"keydown",
	"wheel",
	"touchstart",
] as const;

export interface UseIdleSessionOptions {
	timeoutMs?: number;
	warningMs?: number;
	onExpire?: () => void;
}

export interface IdleSession {
	/** `true` cuando queda poco tiempo y debe mostrarse el aviso. */
	warningOpen: boolean;
	/** `true` cuando el plazo se cumplió y el cierre sigue pendiente. */
	expired: boolean;
	/** Milisegundos restantes hasta el cierre de sesión (nunca negativo). */
	remainingMs: number;
	/** Reinicia el deadline como si hubiera actividad del usuario. */
	extendSession: () => void;
}

function readStoredDeadline(): number | null {
	try {
		if (typeof window === "undefined") {
			return null;
		}

		const raw = window.localStorage.getItem(IDLE_STORAGE_KEY);
		if (raw === null) {
			return null;
		}

		const deadline = Number(raw);
		return Number.isFinite(deadline) ? deadline : null;
	} catch {
		return null;
	}
}

function writeStoredDeadline(deadline: number): void {
	try {
		if (typeof window === "undefined") {
			return;
		}

		window.localStorage.setItem(IDLE_STORAGE_KEY, String(deadline));
	} catch {
		// Sin almacenamiento disponible el hook sigue funcionando en memoria.
	}
}

export function clearIdleDeadline(): void {
	try {
		if (typeof window === "undefined") {
			return;
		}

		window.localStorage.removeItem(IDLE_STORAGE_KEY);
	} catch {
		// Sin almacenamiento no hay nada que limpiar.
	}
}

/**
 * Vigila la inactividad de la sesión mediante un deadline absoluto
 * (`Date.now() + timeoutMs`) guardado en `localStorage`.
 *
 * Cada segundo recalcula el tiempo restante contra `Date.now()` en vez de
 * acumular ticks: así una pestaña suspendida o una recarga no retrasan el
 * vencimiento. La actividad del usuario en la ventana renueva el deadline con
 * un throttle de 5 s, y el evento `storage` adopta deadlines más nuevos de
 * otras pestañas.
 */
export function useIdleSession({
	timeoutMs = IDLE_TIMEOUT_MS,
	warningMs = IDLE_WARNING_MS,
	onExpire,
}: UseIdleSessionOptions = {}): IdleSession {
	const [hydrated, setHydrated] = useState(false);
	const [remainingMs, setRemainingMs] = useState(0);
	const [expired, setExpired] = useState(false);
	const deadlineRef = useRef<number | null>(null);
	const expiredRef = useRef(false);
	const lastActivityRef = useRef<number | null>(null);
	const syncRef = useRef<(() => void) | null>(null);
	const onExpireRef = useRef(onExpire);

	useEffect(() => {
		onExpireRef.current = onExpire;
	}, [onExpire]);

	useEffect(() => {
		const now = Date.now();
		const storedDeadline = readStoredDeadline();
		const initialDeadline = storedDeadline ?? now + timeoutMs;

		deadlineRef.current = initialDeadline;
		if (storedDeadline === null) {
			writeStoredDeadline(initialDeadline);
		}
		setHydrated(true);

		const expire = () => {
			if (expiredRef.current) {
				return;
			}

			// El deadline vencido se conserva en almacenamiento hasta que el
			// logout tenga éxito: si falla, una recarga debe seguir expirando.
			expiredRef.current = true;
			setExpired(true);
			onExpireRef.current?.();
		};

		const sync = () => {
			const deadline = deadlineRef.current;
			if (deadline === null) {
				return;
			}

			const remaining = deadline - Date.now();
			if (remaining <= 0) {
				setRemainingMs(0);
				expire();
				return;
			}

			setRemainingMs(remaining);
		};

		const handleActivity = () => {
			if (expiredRef.current) {
				return;
			}

			const activityNow = Date.now();
			const currentDeadline = deadlineRef.current;
			// Si el deadline ya venció (p. ej. la pestaña estuvo dormida y el
			// tick no corrió), la actividad no revive la sesión: se expira.
			if (currentDeadline !== null && activityNow >= currentDeadline) {
				syncRef.current?.();
				return;
			}

			const lastActivity = lastActivityRef.current;
			if (
				lastActivity !== null &&
				activityNow - lastActivity < IDLE_ACTIVITY_THROTTLE_MS
			) {
				return;
			}

			lastActivityRef.current = activityNow;
			const nextDeadline = activityNow + timeoutMs;
			deadlineRef.current = nextDeadline;
			writeStoredDeadline(nextDeadline);
			setRemainingMs(timeoutMs);
		};

		const handleResume = () => {
			sync();
		};

		const handleStorage = (event: StorageEvent) => {
			if (event.key !== IDLE_STORAGE_KEY || event.newValue === null) {
				return;
			}
			if (expiredRef.current) {
				return;
			}

			const nextDeadline = Number(event.newValue);
			if (!Number.isFinite(nextDeadline)) {
				return;
			}

			const currentDeadline = deadlineRef.current;
			if (currentDeadline !== null && nextDeadline <= currentDeadline) {
				return;
			}

			deadlineRef.current = nextDeadline;
			sync();
		};

		syncRef.current = sync;
		sync();
		const intervalId = window.setInterval(sync, IDLE_TICK_MS);

		for (const eventName of ACTIVITY_EVENTS) {
			window.addEventListener(eventName, handleActivity);
		}
		document.addEventListener("visibilitychange", handleResume);
		window.addEventListener("focus", handleResume);
		window.addEventListener("storage", handleStorage);

		return () => {
			syncRef.current = null;
			window.clearInterval(intervalId);
			for (const eventName of ACTIVITY_EVENTS) {
				window.removeEventListener(eventName, handleActivity);
			}
			document.removeEventListener("visibilitychange", handleResume);
			window.removeEventListener("focus", handleResume);
			window.removeEventListener("storage", handleStorage);
		};
	}, [timeoutMs]);

	const extendSession = useCallback(() => {
		if (expiredRef.current) {
			return;
		}

		const now = Date.now();
		const currentDeadline = deadlineRef.current;
		if (currentDeadline !== null && now >= currentDeadline) {
			syncRef.current?.();
			return;
		}

		const nextDeadline = now + timeoutMs;
		deadlineRef.current = nextDeadline;
		lastActivityRef.current = now;
		writeStoredDeadline(nextDeadline);
		setRemainingMs(timeoutMs);
	}, [timeoutMs]);

	const warningOpen = hydrated && remainingMs > 0 && remainingMs <= warningMs;

	return { warningOpen, expired, remainingMs, extendSession };
}
