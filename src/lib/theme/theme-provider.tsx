"use client";

import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";

import {
	type ResolvedTheme,
	THEME_STORAGE_KEY,
	type ThemePreference,
} from "./theme-script";

type ThemeContextValue = {
	/** Preferencia elegida por la persona usuaria. */
	theme: ThemePreference;
	/** Tema realmente aplicado a `<html>` (resuelve `system`). */
	resolvedTheme: ResolvedTheme;
	setTheme: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isPreference(value: string | null): value is ThemePreference {
	return value === "light" || value === "dark" || value === "system";
}

function systemPrefersDark(): boolean {
	return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function readPreference(): ThemePreference {
	try {
		const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
		return isPreference(stored) ? stored : "system";
	} catch {
		// Algunos navegadores bloquean localStorage: el tema queda en `system`.
		return "system";
	}
}

/** Escribe el tema resuelto en `<html>` y devuelve el valor aplicado. */
function applyPreference(preference: ThemePreference): ResolvedTheme {
	const resolved: ResolvedTheme =
		preference === "dark" || (preference === "system" && systemPrefersDark())
			? "dark"
			: "light";
	const root = document.documentElement;

	root.classList.toggle("dark", resolved === "dark");
	root.classList.toggle("light", resolved === "light");
	root.setAttribute("data-theme", resolved);
	root.setAttribute("data-theme-preference", preference);

	return resolved;
}

function persistPreference(preference: ThemePreference): void {
	try {
		window.localStorage.setItem(THEME_STORAGE_KEY, preference);
	} catch {
		// Sin almacenamiento el tema sigue funcionando durante la sesión.
	}
}

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [theme, setThemeState] = useState<ThemePreference>("system");
	const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

	useEffect(() => {
		const preference = readPreference();
		setThemeState(preference);
		setResolvedTheme(applyPreference(preference));
	}, []);

	useEffect(() => {
		const query = window.matchMedia("(prefers-color-scheme: dark)");
		const onChange = () => {
			if (readPreference() === "system") {
				setResolvedTheme(applyPreference("system"));
			}
		};

		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, []);

	const setTheme = useCallback((preference: ThemePreference) => {
		setThemeState(preference);
		setResolvedTheme(applyPreference(preference));
		persistPreference(preference);
	}, []);

	const value = useMemo(
		() => ({ theme, resolvedTheme, setTheme }),
		[theme, resolvedTheme, setTheme],
	);

	return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
	const context = useContext(ThemeContext);

	if (!context) {
		throw new Error("useTheme debe usarse dentro de <ThemeProvider>.");
	}

	return context;
}
