import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * Un solo runner para unidad e integración.
 *
 * `jsdom` es el entorno por defecto porque la mayoría de la suite renderiza
 * componentes; los módulos puros no lo notan. Los tests se buscan junto al
 * código que cubren y el login queda fuera: es de otro equipo y su archivo de
 * pruebas (`bun:test`) no se recolecta ni se modifica.
 */
export default defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [react()],
	test: {
		environment: "jsdom",
		globals: false,
		setupFiles: ["./src/test/setup.ts"],
		include: ["src/**/*.test.{ts,tsx}"],
		exclude: [
			"node_modules/**",
			".next/**",
			"dist/**",
			"src/features/auth/login/**",
		],
		restoreMocks: true,
		clearMocks: true,
		// Un runner de CI con dos núcleos va bastante más lento que una máquina
		// de desarrollo; el margen por defecto (5 s) es corto para los tests que
		// teclean el formulario campo por campo.
		testTimeout: 15_000,
		hookTimeout: 15_000,
	},
});
