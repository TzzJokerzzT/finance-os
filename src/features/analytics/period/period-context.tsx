"use client";

import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useMemo,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { parsePeriodParams, toPeriodSearchParams } from "./period-params";
import { PERIOD_QUERY_PARAMS, type PeriodSelection } from "./period-types";

interface PeriodContextValue {
	selection: PeriodSelection;
	setSelection: (selection: PeriodSelection) => void;
}

const PeriodContext = createContext<PeriodContextValue | null>(null);

/**
 * Estado global del filtro de periodo (KAN-176): se lee y escribe en la URL
 * para que persista al navegar entre dashboard, analítica y reportes.
 */
export function PeriodProvider({ children }: { children: ReactNode }) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const presetParam = searchParams.get(PERIOD_QUERY_PARAMS.preset);
	const fromParam = searchParams.get(PERIOD_QUERY_PARAMS.from);
	const toParam = searchParams.get(PERIOD_QUERY_PARAMS.to);
	const search = searchParams.toString();

	const selection = useMemo(
		() =>
			parsePeriodParams({
				preset: presetParam,
				from: fromParam,
				to: toParam,
			}),
		[presetParam, fromParam, toParam],
	);

	const setSelection = useCallback(
		(next: PeriodSelection) => {
			const params = new URLSearchParams(search);
			params.delete(PERIOD_QUERY_PARAMS.preset);
			params.delete(PERIOD_QUERY_PARAMS.from);
			params.delete(PERIOD_QUERY_PARAMS.to);
			for (const [key, value] of Object.entries(toPeriodSearchParams(next))) {
				params.set(key, value);
			}

			const query = params.toString();
			router.replace(query ? `${pathname}?${query}` : pathname, {
				scroll: false,
			});
		},
		[pathname, router, search],
	);

	const value = useMemo(
		() => ({ selection, setSelection }),
		[selection, setSelection],
	);

	return (
		<PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>
	);
}

/** Contexto de periodo si existe; útil fuera del layout (p. ej. el 404). */
export function useOptionalPeriod(): PeriodContextValue | null {
	return useContext(PeriodContext);
}

/** Selección de periodo global; exige estar dentro de `PeriodProvider`. */
export function usePeriod(): PeriodContextValue {
	const context = useContext(PeriodContext);

	if (!context) {
		throw new Error("usePeriod debe usarse dentro de PeriodProvider.");
	}

	return context;
}
