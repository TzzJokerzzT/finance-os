// @vitest-environment-options {"url": "https://api.financeos.invalid/login"}

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";

import { toastQueue } from "@/src/components/ui/toast";
import {
	IDLE_STORAGE_KEY,
	IDLE_TIMEOUT_MS,
} from "@/src/hooks/use-idle-session";
import { SESSION_QUERY_KEY } from "@/src/hooks/use-user";
import {
	AUTH_LOGOUT_ENDPOINT,
	AUTH_ME_ENDPOINT,
	type SessionData,
} from "@/src/services/auth/session-service";
import {
	apiUrl,
	close,
	listen,
	resetHandlers,
	server,
} from "@/src/test/msw/server";
import { renderWithProviders } from "@/src/test/render";

import { SessionIdleDialog } from "./session-idle-dialog";

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: replaceMock }),
}));

const SESSION: SessionData = {
	user: {
		id: "0195c3a8-7b1e-7a2c-9d4e-123456789abc",
		email: "ana.perez@example.com",
		displayName: "Ana Pérez",
		createdAt: "2026-12-15T18:30:00.000Z",
	},
	workspace: {
		id: "0195c3a8-7b1e-7a2c-9d4e-abcdef123456",
		name: "Espacio de Ana Pérez",
		role: "OWNER",
	},
};

const LOGOUT_ERROR = "No pudimos cerrar la sesión en el servidor.";

const UNAUTHENTICATED_BODY = {
	status: "error",
	data: null,
	message: "Se requiere una sesión activa.",
	errors: { code: "UNAUTHENTICATED", fields: null },
};

let sessionRevoked = false;

function renderDialog() {
	return renderWithProviders(<SessionIdleDialog />);
}

function setIdleDeadline(msFromNow: number): void {
	window.localStorage.setItem(IDLE_STORAGE_KEY, String(Date.now() + msFromNow));
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
	window.localStorage.clear();
	sessionRevoked = false;
	server.use(
		http.get(apiUrl(AUTH_ME_ENDPOINT), () => {
			if (sessionRevoked) {
				return HttpResponse.json(UNAUTHENTICATED_BODY, { status: 401 });
			}

			return HttpResponse.json({
				status: "success",
				data: SESSION,
				message: "Sesión activa",
			});
		}),
	);
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
	toastQueue.clear();
	window.localStorage.clear();
});

afterAll(() => {
	close();
});

describe("SessionIdleDialog", () => {
	test("muestra el aviso con cuenta regresiva dentro de la ventana de inactividad", async () => {
		setIdleDeadline(90_000);

		renderDialog();

		expect(await screen.findByRole("alertdialog")).toBeVisible();
		expect(screen.getByText("¿Seguir con la sesión abierta?")).toBeVisible();
		expect(
			screen.getByText(/No hubo actividad durante 30 minutos/),
		).toBeVisible();
		expect(screen.getByText("01:30")).toBeVisible();
	});

	test("«Seguir en la sesión» cierra el aviso y renueva el deadline", async () => {
		setIdleDeadline(90_000);
		const user = userEvent.setup();

		renderDialog();

		expect(await screen.findByRole("alertdialog")).toBeVisible();

		const before = Date.now();
		await user.click(
			screen.getByRole("button", { name: "Seguir en la sesión" }),
		);

		await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());

		const stored = Number(window.localStorage.getItem(IDLE_STORAGE_KEY));
		expect(stored).toBeGreaterThanOrEqual(before + IDLE_TIMEOUT_MS);
		expect(stored).toBeLessThanOrEqual(Date.now() + IDLE_TIMEOUT_MS);
	});

	test("«Cerrar sesión ahora» revoca la sesión, limpia la caché y redirige al login", async () => {
		setIdleDeadline(90_000);
		const requests: string[] = [];

		server.use(
			http.post(apiUrl(AUTH_LOGOUT_ENDPOINT), ({ request }) => {
				requests.push(new URL(request.url).pathname);
				sessionRevoked = true;
				return new HttpResponse(null, { status: 204 });
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderDialog();
		queryClient.setQueryData(SESSION_QUERY_KEY, SESSION);

		expect(await screen.findByRole("alertdialog")).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Cerrar sesión ahora" }),
		);

		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(requests).toEqual([AUTH_LOGOUT_ENDPOINT]);
		expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeUndefined();
	});

	test("usa el expiresAt del servidor para abrir el aviso cerca de expirar", async () => {
		const expiresAt = new Date(Date.now() + 90_000).toISOString();
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
				HttpResponse.json({
					status: "success",
					data: { ...SESSION, expiresAt, idleTimeoutSeconds: 90 },
					message: "Sesión activa",
				}),
			),
		);

		renderDialog();

		expect(await screen.findByRole("alertdialog")).toBeVisible();
		expect(
			screen.getByText(/No hubo actividad durante 2 minutos/),
		).toBeVisible();
	});

	test("deriva los minutos del aviso de idleTimeoutSeconds", async () => {
		setIdleDeadline(90_000);
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
				HttpResponse.json({
					status: "success",
					data: { ...SESSION, idleTimeoutSeconds: 900 },
					message: "Sesión activa",
				}),
			),
		);

		renderDialog();

		expect(await screen.findByRole("alertdialog")).toBeVisible();
		expect(
			await screen.findByText(/No hubo actividad durante 15 minutos/),
		).toBeVisible();
	});

	test("«Seguir en la sesión» renueva contra /me y cierra el aviso con el nuevo expiresAt", async () => {
		let calls = 0;
		let renewedDeadline = 0;
		const initialExpiresAt = new Date(Date.now() + 90_000).toISOString();

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () => {
				calls += 1;
				if (calls === 1) {
					return HttpResponse.json({
						status: "success",
						data: {
							...SESSION,
							expiresAt: initialExpiresAt,
							idleTimeoutSeconds: 90,
						},
						message: "Sesión activa",
					});
				}

				renewedDeadline = Date.now() + IDLE_TIMEOUT_MS;
				return HttpResponse.json({
					status: "success",
					data: {
						...SESSION,
						expiresAt: new Date(renewedDeadline).toISOString(),
						idleTimeoutSeconds: 1800,
					},
					message: "Sesión activa",
				});
			}),
		);

		const user = userEvent.setup();
		renderDialog();

		expect(await screen.findByRole("alertdialog")).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Seguir en la sesión" }),
		);

		await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
		expect(calls).toBe(2);
		const stored = Number(window.localStorage.getItem(IDLE_STORAGE_KEY));
		expect(stored).toBeGreaterThanOrEqual(renewedDeadline);
		expect(stored).toBeLessThanOrEqual(Date.now() + IDLE_TIMEOUT_MS);
	});

	test("si la renovación falla muestra un toast y mantiene el aviso", async () => {
		let calls = 0;
		const initialExpiresAt = new Date(Date.now() + 90_000).toISOString();

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () => {
				calls += 1;
				if (calls === 1) {
					return HttpResponse.json({
						status: "success",
						data: {
							...SESSION,
							expiresAt: initialExpiresAt,
							idleTimeoutSeconds: 90,
						},
						message: "Sesión activa",
					});
				}

				return HttpResponse.json(
					{ message: "Error interno del servidor." },
					{ status: 500 },
				);
			}),
		);

		const user = userEvent.setup();
		renderDialog();

		expect(await screen.findByRole("alertdialog")).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Seguir en la sesión" }),
		);

		expect(
			await screen.findByText("No pudimos renovar la sesión en el servidor."),
		).toBeVisible();
		expect(screen.getByText("¿Seguir con la sesión abierta?")).toBeVisible();
		expect(calls).toBe(2);
	});

	test("deshabilita «Seguir en la sesión» mientras el logout está en curso", async () => {
		setIdleDeadline(90_000);
		const logoutGate: { resolve?: () => void } = {};

		server.use(
			http.post(apiUrl(AUTH_LOGOUT_ENDPOINT), async () => {
				await new Promise<void>((resolve) => {
					logoutGate.resolve = resolve;
				});
				return new HttpResponse(null, { status: 204 });
			}),
		);

		const user = userEvent.setup();
		renderDialog();

		expect(await screen.findByRole("alertdialog")).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Cerrar sesión ahora" }),
		);

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Seguir en la sesión" }),
			).toBeDisabled(),
		);

		logoutGate.resolve?.();

		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
	});

	test("si el servidor rechaza el cierre mantiene la sesión y permite reintentar", async () => {
		setIdleDeadline(90_000);
		let attempts = 0;

		server.use(
			http.post(apiUrl(AUTH_LOGOUT_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{ message: "Error interno del servidor." },
						{ status: 500 },
					);
				}

				sessionRevoked = true;
				return new HttpResponse(null, { status: 204 });
			}),
		);

		const user = userEvent.setup();
		const { queryClient } = renderDialog();
		queryClient.setQueryData(SESSION_QUERY_KEY, SESSION);

		expect(await screen.findByRole("alertdialog")).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Cerrar sesión ahora" }),
		);

		expect(await screen.findByText(LOGOUT_ERROR)).toBeVisible();
		expect(replaceMock).not.toHaveBeenCalled();
		expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toEqual(SESSION);

		await user.click(
			screen.getByRole("button", { name: "Cerrar sesión ahora" }),
		);

		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(attempts).toBe(2);
		expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeUndefined();
	});
});
