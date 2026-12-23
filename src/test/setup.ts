import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// React Testing Library solo registra su limpieza automática cuando los
// globales de test están activos; esta suite los importa de forma explícita.
afterEach(() => {
	cleanup();
	// react-aria crea su región aria-live con un timeout de 100 ms la primera
	// vez que anuncia; si el archivo de prueba acaba antes, el timeout se
	// dispara con el jsdom ya cerrado (ReferenceError: document is not
	// defined). Desconectar la región hace que su callback (isConnected)
	// termine sin tocar el DOM. Los archivos con entorno node no tienen DOM.
	if (typeof document === "undefined") return;
	for (const node of document.querySelectorAll("[data-live-announcer]")) {
		node.remove();
	}
});
