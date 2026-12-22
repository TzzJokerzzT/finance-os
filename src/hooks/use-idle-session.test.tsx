import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
	clearIdleDeadline,
	IDLE_STORAGE_KEY,
	IDLE_TIMEOUT_MS,
	IDLE_WARNING_MS,
	useIdleSession,
} from "./use-idle-session";

const START = new Date("2026-01-15T12:00:00.000Z");

function advance(ms: number): void {
	act(() => {
		vi.advanceTimersByTime(ms);
	});
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(START);
	window.localStorage.clear();
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	window.localStorage.clear();
});

describe("useIdleSession", () => {
	test("guarda el deadline absoluto al montar", () => {
		renderHook(() => useIdleSession({ onExpire: vi.fn() }));

		expect(Number(window.localStorage.getItem(IDLE_STORAGE_KEY))).toBe(
			Date.now() + IDLE_TIMEOUT_MS,
		);
	});

	test("retoma un deadline guardado dentro de la ventana de aviso", () => {
		const deadline = Date.now() + 90_000;
		window.localStorage.setItem(IDLE_STORAGE_KEY, String(deadline));

		const { result } = renderHook(() => useIdleSession({ onExpire: vi.fn() }));

		expect(result.current.warningOpen).toBe(true);
		expect(result.current.remainingMs).toBe(90_000);
	});

	test("no muestra aviso antes de los 28 minutos", () => {
		const onExpire = vi.fn();
		const { result } = renderHook(() => useIdleSession({ onExpire }));

		advance(IDLE_TIMEOUT_MS - IDLE_WARNING_MS - 1_000);

		expect(result.current.warningOpen).toBe(false);
		expect(result.current.remainingMs).toBe(IDLE_WARNING_MS + 1_000);
		expect(onExpire).not.toHaveBeenCalled();
	});

	test("abre el aviso a los 28 minutos con el tiempo restante", () => {
		const { result } = renderHook(() => useIdleSession({ onExpire: vi.fn() }));

		advance(IDLE_TIMEOUT_MS - IDLE_WARNING_MS);

		expect(result.current.warningOpen).toBe(true);
		expect(result.current.remainingMs).toBe(IDLE_WARNING_MS);

		advance(30_000);

		expect(result.current.warningOpen).toBe(true);
		expect(result.current.remainingMs).toBe(IDLE_WARNING_MS - 30_000);
	});

	test("extendSession reinicia el deadline y oculta el aviso", () => {
		const { result } = renderHook(() => useIdleSession({ onExpire: vi.fn() }));

		advance(IDLE_TIMEOUT_MS - IDLE_WARNING_MS);
		expect(result.current.warningOpen).toBe(true);

		act(() => {
			result.current.extendSession();
		});

		expect(result.current.warningOpen).toBe(false);
		expect(result.current.remainingMs).toBe(IDLE_TIMEOUT_MS);
		expect(Number(window.localStorage.getItem(IDLE_STORAGE_KEY))).toBe(
			Date.now() + IDLE_TIMEOUT_MS,
		);
	});

	test("la actividad del usuario pospone el deadline", () => {
		const onExpire = vi.fn();
		const { result } = renderHook(() => useIdleSession({ onExpire }));

		advance(10 * 60 * 1000);
		act(() => {
			window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
		});

		expect(Number(window.localStorage.getItem(IDLE_STORAGE_KEY))).toBe(
			Date.now() + IDLE_TIMEOUT_MS,
		);

		advance(20 * 60 * 1000);

		expect(onExpire).not.toHaveBeenCalled();
		expect(result.current.warningOpen).toBe(false);
	});

	test("al cumplirse el tiempo de inactividad llama onExpire una sola vez", () => {
		const onExpire = vi.fn();
		const { result } = renderHook(() => useIdleSession({ onExpire }));

		advance(IDLE_TIMEOUT_MS);

		expect(onExpire).toHaveBeenCalledTimes(1);
		expect(result.current.warningOpen).toBe(false);

		advance(5 * 60 * 1000);

		expect(onExpire).toHaveBeenCalledTimes(1);
	});

	test("adopta un deadline mayor recibido de otra pestaña", () => {
		const { result } = renderHook(() => useIdleSession({ onExpire: vi.fn() }));

		advance(IDLE_TIMEOUT_MS - IDLE_WARNING_MS);
		expect(result.current.warningOpen).toBe(true);

		const nextDeadline = Date.now() + IDLE_TIMEOUT_MS;
		act(() => {
			window.localStorage.setItem(IDLE_STORAGE_KEY, String(nextDeadline));
			window.dispatchEvent(
				new StorageEvent("storage", {
					key: IDLE_STORAGE_KEY,
					newValue: String(nextDeadline),
				}),
			);
		});

		expect(result.current.warningOpen).toBe(false);
		expect(result.current.remainingMs).toBe(IDLE_TIMEOUT_MS);
	});

	test("una actividad posterior al vencimiento no renueva la sesión", () => {
		const onExpire = vi.fn();
		const { result } = renderHook(() => useIdleSession({ onExpire }));

		// La pestaña estuvo dormida: el reloj avanzó sin que corriera el tick.
		vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS + 1_000);
		act(() => {
			window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
		});

		expect(onExpire).toHaveBeenCalledTimes(1);
		expect(result.current.expired).toBe(true);
		// El deadline vencido se conserva hasta que el logout tenga éxito.
		expect(
			Number(window.localStorage.getItem(IDLE_STORAGE_KEY)),
		).toBeLessThanOrEqual(Date.now());
	});

	test("clearIdleDeadline evita heredar un deadline vencido en una sesión nueva", () => {
		window.localStorage.setItem(IDLE_STORAGE_KEY, String(Date.now() - 1_000));

		act(() => {
			clearIdleDeadline();
		});

		const onExpire = vi.fn();
		const { result } = renderHook(() => useIdleSession({ onExpire }));

		expect(onExpire).not.toHaveBeenCalled();
		expect(result.current.remainingMs).toBe(IDLE_TIMEOUT_MS);
	});
});
