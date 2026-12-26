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
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";

interface RouteGuardFailure {
	scope: "session" | "prefetch";
	rateLimited: boolean;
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
	const prefetchRateLimited = dashboardQueries.some(
		(query) => query.isError && isRateLimited(query.error),
	);

	useEffect(() => {
		if (unauthorized) {
			replace("/login");
		}
	}, [unauthorized, replace]);

	// Guarda qué falló para no perder el mensaje mientras el reintento está en
	// vuelo (TanStack Query pasa la consulta a `pending` y limpia `isError`).
	useEffect(() => {
		if (isError) {
			setFailure({ scope: "session", rateLimited: isRateLimited(error) });
		} else if (prefetchFailed) {
			setFailure({ scope: "prefetch", rateLimited: prefetchRateLimited });
		}
	}, [isError, error, prefetchFailed, prefetchRateLimited]);

	const retry = () => {
		if (retrying) {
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
					<Button onClick={retry} isLoading={retrying} isDisabled={retrying}>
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
