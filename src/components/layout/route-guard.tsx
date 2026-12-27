"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueries } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import { Button, Panel } from "@/src/components/ui";
import {
	DASHBOARD_PREFETCH_QUERIES,
	type DashboardPrefetchQuery,
} from "@/src/hooks/dashboard-prefetch";
import { useCurrentUser } from "@/src/hooks/use-user";

import { AppPreloader } from "./app-preloader";

function isUnauthorized(error: unknown): boolean {
	return isAxiosError(error) && error.response?.status === 401;
}

function isRateLimited(error: unknown): boolean {
	return isAxiosError(error) && error.response?.status === 429;
}

const RATE_LIMITED_MESSAGE =
	"Hiciste demasiadas solicitudes. Espera un momento y vuelve a intentarlo.";
const DEFAULT_RETRY_AFTER_SECONDS = 60;

/** Segundos de `Retry-After` (cabecera expuesta en CORS) si es válida. */
export function retryAfterSeconds(error: unknown): number | null {
	if (!isRateLimited(error) || !isAxiosError(error)) {
		return null;
	}

	const headers = error.response?.headers as
		| { get?: (name: string) => unknown; [key: string]: unknown }
		| undefined;
	const raw =
		typeof headers?.get === "function"
			? headers.get("retry-after")
			: (headers?.["retry-after"] ?? headers?.["Retry-After"]);
	const seconds = Number(raw);

	return Number.isFinite(seconds) && seconds >= 1 ? Math.ceil(seconds) : null;
}

/** Espera antes de reintentar: `Retry-After` si existe o 60 s por defecto. */
function rateLimitWaitSeconds(error: unknown): number {
	return retryAfterSeconds(error) ?? DEFAULT_RETRY_AFTER_SECONDS;
}

interface RouteGuardFailure {
	scope: "session" | "prefetch";
	rateLimited: boolean;
	/** Instante (ms) hasta el que no se puede reintentar tras un 429. */
	blockedUntilMs: number;
}

/**
 * Guarda de rutas privadas: no revela el contenido del dashboard hasta tener
 * una sesión activa y las consultas iniciales del panel resueltas.
 *
 * Esas consultas se registran en `DASHBOARD_PREFETCH_QUERIES`
 * (`src/hooks/dashboard-prefetch.ts`): la guarda las precarga en paralelo con
 * la sesión y mantiene el preloader hasta que todas terminan, de modo que el
 * panel aparece con los datos listos.
 */
export function RouteGuard({
	children,
	prefetchQueries = DASHBOARD_PREFETCH_QUERIES,
}: {
	children: ReactNode;
	/** Consultas iniciales del panel; por defecto, el registro de la app. */
	prefetchQueries?: readonly DashboardPrefetchQuery[];
}) {
	const { replace } = useRouter();
	const { isPending, isError, isSuccess, error, refetch } = useCurrentUser();
	const unauthorized = isError && isUnauthorized(error);
	const [retrying, setRetrying] = useState(false);
	const [failure, setFailure] = useState<RouteGuardFailure | null>(null);
	const [remainingSeconds, setRemainingSeconds] = useState(0);

	const dashboardQueries = useQueries({
		queries: prefetchQueries.map(({ queryKey, queryFn }) => ({
			queryKey,
			queryFn,
			retry: false,
			enabled: isSuccess,
		})),
	});

	const prefetchPending =
		isSuccess && dashboardQueries.some((query) => query.isPending);
	const prefetchFailed =
		isSuccess && dashboardQueries.some((query) => query.isError);
	const prefetchError = dashboardQueries.find((query) => query.isError)?.error;
	const prefetchRateLimited =
		prefetchError !== undefined && isRateLimited(prefetchError);
	const prefetchWaitSeconds = prefetchRateLimited
		? rateLimitWaitSeconds(prefetchError)
		: 0;

	useEffect(() => {
		if (unauthorized) {
			replace("/login");
		}
	}, [unauthorized, replace]);

	// Guarda qué falló para no perder el mensaje mientras el reintento está en
	// vuelo (TanStack Query pasa la consulta a `pending` y limpia `isError`).
	useEffect(() => {
		if (isError) {
			const rateLimited = isRateLimited(error);
			const waitSeconds = rateLimited ? rateLimitWaitSeconds(error) : 0;
			// El mensaje y el bloqueo se fijan juntos: si se separan en dos
			// efectos hay un render con el 429 visible y «Reintentar» activo.
			setFailure({
				scope: "session",
				rateLimited,
				blockedUntilMs: rateLimited ? Date.now() + waitSeconds * 1_000 : 0,
			});
			setRemainingSeconds(waitSeconds);
			return;
		}

		if (prefetchFailed) {
			setFailure({
				scope: "prefetch",
				rateLimited: prefetchRateLimited,
				blockedUntilMs: prefetchRateLimited
					? Date.now() + prefetchWaitSeconds * 1_000
					: 0,
			});
			setRemainingSeconds(prefetchWaitSeconds);
		}
	}, [
		isError,
		error,
		prefetchFailed,
		prefetchRateLimited,
		prefetchWaitSeconds,
	]);

	const blockedUntilMs = failure?.rateLimited ? failure.blockedUntilMs : 0;

	useEffect(() => {
		if (blockedUntilMs <= 0) {
			setRemainingSeconds(0);
			return;
		}

		const update = (): boolean => {
			const left = Math.max(
				0,
				Math.ceil((blockedUntilMs - Date.now()) / 1_000),
			);
			setRemainingSeconds(left);

			return left <= 0;
		};

		if (update()) {
			return;
		}

		const timer = setInterval(() => {
			if (update()) {
				clearInterval(timer);
			}
		}, 1_000);

		return () => clearInterval(timer);
	}, [blockedUntilMs]);

	const retryBlocked = remainingSeconds > 0;
	const retryWaitSecondsLeft = remainingSeconds;

	const retry = () => {
		if (retrying || retryBlocked) {
			return;
		}

		setRetrying(true);
		void (async () => {
			try {
				// `cancelRefetch: false`: un reintento no debe abortar la petición
				// en vuelo (eso dejaría la petición cancelada y sin resultado).
				await refetch({ cancelRefetch: false });
				await Promise.all(
					dashboardQueries
						.filter((query) => query.isError)
						.map((query) => query.refetch({ cancelRefetch: false })),
				);
			} finally {
				setRetrying(false);
			}
		})();
	};

	if (unauthorized || (isPending && !retrying)) {
		return <AppPreloader />;
	}

	if (isError || prefetchFailed || retrying) {
		const panelFailure: RouteGuardFailure = failure ?? {
			scope: prefetchFailed ? "prefetch" : "session",
			rateLimited: prefetchRateLimited,
			blockedUntilMs: 0,
		};
		const failureMessage = panelFailure.rateLimited
			? RATE_LIMITED_MESSAGE
			: panelFailure.scope === "session"
				? "No pudimos cargar tu sesión."
				: "No pudimos cargar los datos del panel.";

		return (
			<div className="grid min-h-svh place-items-center bg-app px-s-5">
				<Panel className="flex w-full max-w-sm flex-col items-center gap-s-4 text-center">
					<p className="text-body text-text-2">{failureMessage}</p>
					{retryBlocked ? (
						<p className="text-small text-text-3">
							Podrás reintentar en {retryWaitSecondsLeft} s.
						</p>
					) : null}
					<Button
						onClick={retry}
						isLoading={retrying}
						isDisabled={retrying || retryBlocked}
					>
						{retrying ? "Reintentando…" : "Reintentar"}
					</Button>
				</Panel>
			</div>
		);
	}

	if (prefetchPending) {
		return <AppPreloader />;
	}

	return <>{children}</>;
}
