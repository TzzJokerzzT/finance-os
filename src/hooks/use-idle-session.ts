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
/** Margen local mientras el servidor confirma una renovación en vuelo. */
const RENEW_GRACE_MS = 15_000;
/** Tiempo tras el cual una renovación en vuelo deja de bloquear reintentos. */
const RENEW_RETRY_AFTER_MS = 5_000;

type RenewOptions = {
	grace?: boolean;
	force?: boolean;
	resetFailure?: boolean;
};
const ACTIVITY_EVENTS = [
	"pointerdown",
	"keydown",
	"wheel",
	"touchstart",
] as const;

export interface UseIdleSessionOptions {
	timeoutMs?: number;
	warningMs?: number;
	/** Deadline ISO 8601 del servidor; si es válido manda sobre el local. */
	expiresAt?: string | null;
	onExpire?: () => void;
	/** Pide al servidor que deslice la ventana de inactividad. */
	onRenew?: () => void | Promise<unknown>;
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

function parseServerExpiresAt(value: string | null | undefined): number | null {
	if (typeof value !== "string" || value.length === 0) {
		return null;
	}

	const parsed = Date.parse(value);
	return Number.isFinite(parsed) ? parsed : null;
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
 * Vigila la inactividad de la sesión mediante un deadline absoluto.
 *
 * Con un `expiresAt` válido, el deadline del servidor es la fuente de verdad:
 * la actividad no lo estira localmente y solo pide una renovación (`onRenew`)
 * con throttle. Sin deadline del servidor conserva el modo local de siempre
 * (`Date.now() + timeoutMs`) guardado en `localStorage`.
 *
 * Cada segundo recalcula el tiempo restante contra `Date.now()` en vez de
 * acumular ticks: así una pestaña suspendida o una recarga no retrasan el
 * vencimiento. La actividad del usuario en el modo local renueva el deadline
 * con un throttle de 5 s, y el evento `storage` adopta deadlines más nuevos de
 * otras pestañas.
 */
export function useIdleSession({
	timeoutMs = IDLE_TIMEOUT_MS,
	warningMs = IDLE_WARNING_MS,
	expiresAt = null,
	onExpire,
	onRenew,
}: UseIdleSessionOptions = {}): IdleSession {
	const [hydrated, setHydrated] = useState(false);
	const [remainingMs, setRemainingMs] = useState(0);
	const [expired, setExpired] = useState(false);
	const deadlineRef = useRef<number | null>(null);
	const expiredRef = useRef(false);
	const lastActivityRef = useRef<number | null>(null);
	const syncRef = useRef<(() => void) | null>(null);
	const onExpireRef = useRef(onExpire);
	const onRenewRef = useRef(onRenew);
	const expiresAtRef = useRef(expiresAt);
	const serverModeRef = useRef(false);
	const serverDeadlineRef = useRef<number | null>(null);
	const requestRenewRef = useRef<((options?: RenewOptions) => void) | null>(
		null,
	);
	const renewingRef = useRef(false);
	const renewStartedRef = useRef(0);
	const renewalFailedRef = useRef(false);

	useEffect(() => {
		onExpireRef.current = onExpire;
	}, [onExpire]);

	useEffect(() => {
		onRenewRef.current = onRenew;
	}, [onRenew]);

	useEffect(() => {
		expiresAtRef.current = expiresAt;
	}, [expiresAt]);

	useEffect(() => {
		const now = Date.now();
		const parsedExpiresAt = parseServerExpiresAt(expiresAtRef.current);

		if (parsedExpiresAt !== null) {
			// La ventana de inactividad es relativa al momento de la respuesta:
			// así un reloj de cliente desfasado no adelanta ni retrasa el cierre.
			serverModeRef.current = true;
			serverDeadlineRef.current = parsedExpiresAt;
			const nextDeadline = now + timeoutMs;
			deadlineRef.current = nextDeadline;
			writeStoredDeadline(nextDeadline);
		} else {
			serverModeRef.current = false;
			serverDeadlineRef.current = null;
			const storedDeadline = readStoredDeadline();
			const initialDeadline = storedDeadline ?? now + timeoutMs;

			deadlineRef.current = initialDeadline;
			if (storedDeadline === null) {
				writeStoredDeadline(initialDeadline);
			}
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
			if (serverModeRef.current) {
				// El servidor es el único que puede deslizar su deadline.
				requestRenewRef.current?.({ grace: true });
				return;
			}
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

	useEffect(() => {
		const parsedExpiresAt = parseServerExpiresAt(expiresAt);
		if (parsedExpiresAt === null || expiredRef.current) {
			return;
		}

		const currentServerDeadline = serverDeadlineRef.current;
		if (
			serverModeRef.current &&
			currentServerDeadline !== null &&
			parsedExpiresAt <= currentServerDeadline
		) {
			return;
		}

		serverModeRef.current = true;
		serverDeadlineRef.current = parsedExpiresAt;
		const nextDeadline = Date.now() + timeoutMs;
		deadlineRef.current = nextDeadline;
		writeStoredDeadline(nextDeadline);
		syncRef.current?.();
	}, [expiresAt, timeoutMs]);

	const requestRenew = useCallback((options?: RenewOptions) => {
		if (expiredRef.current) {
			return;
		}

		const now = Date.now();
		if (options?.resetFailure) {
			renewalFailedRef.current = false;
		}
		const pendingRecently =
			renewingRef.current &&
			now - renewStartedRef.current < RENEW_RETRY_AFTER_MS;
		if (pendingRecently && !options?.force) {
			return;
		}

		// La gracia solo se concede a una renovación real (promesa) y nunca se
		// renueva mientras otra sigue en vuelo o tras un fallo previo de
		// actividad: así la actividad no mantiene viva la sesión indefinidamente.
		const canGrace =
			options?.grace === true &&
			!renewalFailedRef.current &&
			!renewingRef.current;
		const result = onRenewRef.current?.();
		if (!result || typeof (result as Promise<unknown>).then !== "function") {
			return;
		}

		if (canGrace) {
			const currentDeadline = deadlineRef.current;
			const graceDeadline = now + RENEW_GRACE_MS;
			if (currentDeadline === null || currentDeadline < graceDeadline) {
				deadlineRef.current = graceDeadline;
				writeStoredDeadline(graceDeadline);
				setRemainingMs(graceDeadline - now);
			}
		}

		renewingRef.current = true;
		renewStartedRef.current = now;
		const settle = (failed: boolean) => {
			renewingRef.current = false;
			renewalFailedRef.current = failed;
			syncRef.current?.();
		};
		void (result as Promise<unknown>).then(
			() => {
				settle(false);
			},
			() => {
				settle(true);
			},
		);
	}, []);

	useEffect(() => {
		requestRenewRef.current = requestRenew;
	}, [requestRenew]);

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

		if (serverModeRef.current) {
			requestRenew({ grace: true, force: true, resetFailure: true });
			return;
		}

		const nextDeadline = now + timeoutMs;
		deadlineRef.current = nextDeadline;
		lastActivityRef.current = now;
		writeStoredDeadline(nextDeadline);
		setRemainingMs(timeoutMs);
	}, [timeoutMs, requestRenew]);

	const warningOpen = hydrated && remainingMs > 0 && remainingMs <= warningMs;

	return { warningOpen, expired, remainingMs, extendSession };
}
