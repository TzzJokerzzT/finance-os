/**
 * Tema de FinanceOS: clave de almacenamiento y script de arranque.
 *
 * El script se inyecta como `<script>` en línea y bloqueante en el `<head>` de
 * `app/layout.tsx` (con `dangerouslySetInnerHTML`), para que la clase del tema
 * exista durante el parseo del documento y no haya destello claro sobre oscuro.
 * Este módulo es la única fuente del texto que se inyecta.
 */

export const THEME_STORAGE_KEY = "financeos-theme";

export type ThemePreference = "light" | "dark" | "system";

export type ResolvedTheme = "light" | "dark";

export const THEME_PREFERENCES: readonly ThemePreference[] = [
	"light",
	"dark",
	"system",
];

/** Aplica el tema resuelto a `<html>`: clase, `data-theme` y preferencia. */
export const themeInitScript = `(function(){try{var key="${THEME_STORAGE_KEY}",root=document.documentElement,stored=null;try{stored=window.localStorage.getItem(key)}catch(error){stored=null}var preference=stored==="light"||stored==="dark"||stored==="system"?stored:"system",dark=preference==="dark"||(preference==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);root.classList.toggle("dark",dark);root.classList.toggle("light",!dark);root.setAttribute("data-theme",dark?"dark":"light");root.setAttribute("data-theme-preference",preference)}catch(error){}})();`;
