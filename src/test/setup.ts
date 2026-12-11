import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// React Testing Library solo registra su limpieza automática cuando los
// globales de test están activos; esta suite los importa de forma explícita.
afterEach(() => {
	cleanup();
});
