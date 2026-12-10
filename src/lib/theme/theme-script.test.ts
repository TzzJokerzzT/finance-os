import { afterEach, describe, expect, test, vi } from "vitest";

import {
	THEME_PREFERENCES,
	THEME_STORAGE_KEY,
	themeInitScript,
} from "./theme-script";

/** El script se inyecta como `<script>` en línea: se evalúa tal cual llega. */
function runThemeInitScript() {
	new Function(themeInitScript)();
}

/** jsdom no implementa `matchMedia`; el script solo lee `.matches`. */
function stubPrefersDark(matches: boolean) {
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches,
		media: query,
		onchange: null,
		addEventListener() {},
		removeEventListener() {},
		addListener() {},
		removeListener() {},
		dispatchEvent: () => false,
	}));
}

function html() {
	return document.documentElement;
}

afterEach(() => {
	vi.unstubAllGlobals();
	window.localStorage.clear();
	html().className = "";
	html().removeAttribute("data-theme");
	html().removeAttribute("data-theme-preference");
});

describe("contrato de themeInitScript", () => {
	test("lee la misma clave de almacenamiento que exporta el módulo", () => {
		expect(themeInitScript).toContain(THEME_STORAGE_KEY);
	});

	test("reconoce las tres preferencias exportadas y el modo del sistema", () => {
		for (const preference of THEME_PREFERENCES) {
			expect(themeInitScript).toContain(`"${preference}"`);
		}

		expect(THEME_PREFERENCES).toEqual(["light", "dark", "system"]);
		expect(themeInitScript).toContain("prefers-color-scheme: dark");
	});
});

describe("themeInitScript sobre <html>", () => {
	test("con «dark» guardado deja el documento en oscuro", () => {
		window.localStorage.setItem(THEME_STORAGE_KEY, "dark");

		runThemeInitScript();

		expect(html().classList.contains("dark")).toBe(true);
		expect(html().classList.contains("light")).toBe(false);
		expect(html().getAttribute("data-theme")).toBe("dark");
		expect(html().getAttribute("data-theme-preference")).toBe("dark");
	});

	test("con «light» guardado deja el documento en claro", () => {
		window.localStorage.setItem(THEME_STORAGE_KEY, "light");

		runThemeInitScript();

		expect(html().classList.contains("light")).toBe(true);
		expect(html().classList.contains("dark")).toBe(false);
		expect(html().getAttribute("data-theme")).toBe("light");
		expect(html().getAttribute("data-theme-preference")).toBe("light");
	});

	test("sin preferencia guardada sigue al sistema cuando pide oscuro", () => {
		stubPrefersDark(true);

		runThemeInitScript();

		expect(html().classList.contains("dark")).toBe(true);
		expect(html().getAttribute("data-theme")).toBe("dark");
		expect(html().getAttribute("data-theme-preference")).toBe("system");
	});

	test("sin preferencia guardada y sistema claro arranca en claro", () => {
		stubPrefersDark(false);

		runThemeInitScript();

		expect(html().classList.contains("light")).toBe(true);
		expect(html().classList.contains("dark")).toBe(false);
		expect(html().getAttribute("data-theme-preference")).toBe("system");
	});

	test("un valor guardado desconocido cae en el sistema, no en el valor crudo", () => {
		stubPrefersDark(false);
		window.localStorage.setItem(THEME_STORAGE_KEY, "neon");

		runThemeInitScript();

		expect(html().getAttribute("data-theme-preference")).toBe("system");
		expect(html().classList.contains("light")).toBe(true);
	});

	test("reejecutado alterna las clases: nunca quedan «light» y «dark» juntas", () => {
		stubPrefersDark(true);
		window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
		runThemeInitScript();

		window.localStorage.setItem(THEME_STORAGE_KEY, "light");
		runThemeInitScript();

		expect(html().classList.contains("light")).toBe(true);
		expect(html().classList.contains("dark")).toBe(false);
		expect(html().getAttribute("data-theme")).toBe("light");
	});
});
