import { describe, expect, test } from "vitest";

import { formatCop, formatPercent } from "./money";

/** Menos tipográfico U+2212, no el guion del teclado. */
const MINUS = "\u2212";

describe("formatCop", () => {
	test("formatea pesos en es-CO con punto de miles y sin decimales", () => {
		expect(formatCop(4250000)).toBe("$4.250.000");
		expect(formatCop(123456789)).toBe("$123.456.789");
	});

	test("los negativos van con el menos tipográfico delante del símbolo y sin espacio", () => {
		expect(formatCop(-1850000)).toBe(`${MINUS}$1.850.000`);
		expect(formatCop(-1850000, { showSign: true })).toBe(`${MINUS}$1.850.000`);
	});

	test("showSign antepone + solo a los valores positivos", () => {
		expect(formatCop(2440000, { showSign: true })).toBe("+$2.440.000");
		expect(formatCop(2440000)).toBe("$2.440.000");
	});

	test("el cero nunca lleva signo, aunque se pida showSign", () => {
		expect(formatCop(0)).toBe("$0");
		expect(formatCop(0, { showSign: true })).toBe("$0");
		expect(formatCop(-0, { showSign: true })).toBe("$0");
	});

	test("redondea los centavos al peso entero", () => {
		expect(formatCop(4250000.4)).toBe("$4.250.000");
		expect(formatCop(4250000.6)).toBe("$4.250.001");
		expect(formatCop(999.5)).toBe("$1.000");
	});
});

describe("formatPercent", () => {
	test("va sin decimales y con un espacio normal antes del signo", () => {
		expect(formatPercent(93)).toBe("93 %");
		expect(formatPercent(93)).not.toContain("\u00a0");
	});

	test("redondea al entero más cercano", () => {
		expect(formatPercent(92.4)).toBe("92 %");
		expect(formatPercent(92.5)).toBe("93 %");
		expect(formatPercent(0)).toBe("0 %");
		expect(formatPercent(100)).toBe("100 %");
	});
});
