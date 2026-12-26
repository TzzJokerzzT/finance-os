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

import { useCurrentUser } from "@/src/hooks/use-user";
import {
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

import { RouteGuard } from "./route-guard";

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

const CHILD_TEXT = "Contenido protegido del panel";
const PRELOADER_TEXT = "Cargando tu panel…";

function renderGuard() {
	return renderWithProviders(
		<RouteGuard>
			<p>{CHILD_TEXT}</p>
		</RouteGuard>,
	);
}

function sessionResponse() {
	return HttpResponse.json({
		status: "success",
		data: SESSION,
		message: "Sesión activa",
	});
}

beforeAll(() => {
	listen();
});

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.financeos.invalid");
});

afterEach(() => {
	resetHandlers();
	vi.unstubAllEnvs();
});

afterAll(() => {
	close();
});

describe("RouteGuard", () => {
	test("mientras la sesión está en vuelo muestra el preloader y oculta el hijo", async () => {
		let release = () => {
			// Se reemplaza cuando la promesa se construye.
		};
		const gate = new Promise<void>((resolve) => {
			release = () => {
				resolve();
			};
		});

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), async () => {
				await gate;
				return sessionResponse();
			}),
		);

		renderGuard();

		expect(await screen.findByText(PRELOADER_TEXT)).toBeVisible();
		expect(screen.getByRole("status")).toBeInTheDocument();
		expect(screen.queryByText(CHILD_TEXT)).toBeNull();

		release();
		await waitFor(() => expect(screen.getByText(CHILD_TEXT)).toBeVisible());
		expect(screen.queryByText(PRELOADER_TEXT)).toBeNull();
	});

	test("con sesión activa renderiza el hijo y oculta el preloader", async () => {
		server.use(http.get(apiUrl(AUTH_ME_ENDPOINT), () => sessionResponse()));

		renderGuard();

		expect(await screen.findByText(CHILD_TEXT)).toBeVisible();
		expect(screen.queryByText(PRELOADER_TEXT)).toBeNull();
		expect(replaceMock).not.toHaveBeenCalled();
	});

	test("KAN-298: no repite /auth/me cuando un hijo monta otro consumidor de la sesión", async () => {
		let meRequests = 0;

		function SessionProbe() {
			const { data } = useCurrentUser();

			return <span>Hola {data?.user.displayName}</span>;
		}

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () => {
				meRequests += 1;
				return sessionResponse();
			}),
		);

		renderWithProviders(
			<RouteGuard>
				<SessionProbe />
			</RouteGuard>,
		);

		expect(await screen.findByText("Hola Ana Pérez")).toBeVisible();
		expect(meRequests).toBe(1);
	});

	test("KAN-298: con un 429 muestra el mensaje específico y bloquea Reintentar con Retry-After", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{
							status: "error",
							data: null,
							message: "Demasiadas peticiones.",
							errors: { code: "RATE_LIMITED", fields: null },
						},
						{ status: 429, headers: { "Retry-After": "1" } },
					);
				}

				return sessionResponse();
			}),
		);

		const user = userEvent.setup();
		renderGuard();

		expect(
			await screen.findByText(
				"Hiciste demasiadas solicitudes. Espera un momento y vuelve a intentarlo.",
			),
		).toBeVisible();
		expect(screen.queryByText("No pudimos cargar tu sesión.")).toBeNull();
		const retryButton = screen.getByRole("button", { name: "Reintentar" });
		expect(retryButton).toBeDisabled();
		expect(screen.getByText(/Podrás reintentar en \d+ s\./)).toBeVisible();
		expect(replaceMock).not.toHaveBeenCalled();

		await waitFor(() => expect(retryButton).toBeEnabled(), {
			timeout: 3_000,
		});
		await user.click(retryButton);

		expect(await screen.findByText(CHILD_TEXT)).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("KAN-298: sin Retry-After bloquea Reintentar 60 segundos", async () => {
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Demasiadas peticiones.",
						errors: { code: "RATE_LIMITED", fields: null },
					},
					{ status: 429 },
				),
			),
		);

		renderGuard();

		expect(
			await screen.findByText(
				"Hiciste demasiadas solicitudes. Espera un momento y vuelve a intentarlo.",
			),
		).toBeVisible();
		expect(screen.getByRole("button", { name: "Reintentar" })).toBeDisabled();
		expect(
			screen.getByText(/Podrás reintentar en (59|60|61) s\./),
		).toBeVisible();
	});

	test("con 401 redirige al login y no renderiza el hijo", async () => {
		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () =>
				HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Se requiere una sesión activa.",
						errors: { code: "UNAUTHENTICATED", fields: null },
					},
					{ status: 401 },
				),
			),
		);

		renderGuard();

		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(screen.getByText(PRELOADER_TEXT)).toBeVisible();
		expect(screen.queryByText(CHILD_TEXT)).toBeNull();
	});

	test("mantiene el preloader hasta que terminan las consultas iniciales del panel", async () => {
		let release = () => {
			// Se reemplaza cuando la promesa se construye.
		};
		const gate = new Promise<void>((resolve) => {
			release = () => {
				resolve();
			};
		});
		const queryFn = vi.fn(async () => {
			await gate;
			return { ok: true };
		});

		server.use(http.get(apiUrl(AUTH_ME_ENDPOINT), () => sessionResponse()));

		renderWithProviders(
			<RouteGuard
				prefetchQueries={[{ queryKey: ["dashboard", "inicial"], queryFn }]}
			>
				<p>{CHILD_TEXT}</p>
			</RouteGuard>,
		);

		expect(await screen.findByText(PRELOADER_TEXT)).toBeVisible();
		await waitFor(() => expect(queryFn).toHaveBeenCalled());
		expect(screen.queryByText(CHILD_TEXT)).toBeNull();

		release();
		expect(await screen.findByText(CHILD_TEXT)).toBeVisible();
		expect(screen.queryByText(PRELOADER_TEXT)).toBeNull();
	});

	test("con un error del servidor ofrece reintentar y revela el hijo al recuperarse", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{ message: "Error interno del servidor." },
						{ status: 500 },
					);
				}

				return sessionResponse();
			}),
		);

		const user = userEvent.setup();
		renderGuard();

		expect(
			await screen.findByText("No pudimos cargar tu sesión."),
		).toBeVisible();
		expect(screen.queryByText(CHILD_TEXT)).toBeNull();

		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		expect(await screen.findByText(CHILD_TEXT)).toBeVisible();
		expect(attempts).toBe(2);
	});

	test("si el reintento devuelve 401 redirige al login", async () => {
		let attempts = 0;

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{ message: "Error interno del servidor." },
						{ status: 500 },
					);
				}

				return HttpResponse.json(
					{
						status: "error",
						data: null,
						message: "Se requiere una sesión activa.",
						errors: { code: "UNAUTHENTICATED", fields: null },
					},
					{ status: 401 },
				);
			}),
		);

		const user = userEvent.setup();
		renderGuard();

		expect(
			await screen.findByText("No pudimos cargar tu sesión."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login"));
		expect(screen.queryByText(CHILD_TEXT)).toBeNull();
	});

	test("muestra retroalimentación y evita peticiones duplicadas al reintentar", async () => {
		let attempts = 0;
		let release = () => {
			// Se reemplaza cuando la promesa se construye.
		};
		const gate = new Promise<void>((resolve) => {
			release = () => {
				resolve();
			};
		});

		server.use(
			http.get(apiUrl(AUTH_ME_ENDPOINT), async () => {
				attempts += 1;

				if (attempts === 1) {
					return HttpResponse.json(
						{ message: "Error interno del servidor." },
						{ status: 500 },
					);
				}

				await gate;
				return sessionResponse();
			}),
		);

		const user = userEvent.setup();
		renderGuard();

		expect(
			await screen.findByText("No pudimos cargar tu sesión."),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		const retrying = await screen.findByRole("button", {
			name: /Reintentando/,
		});
		expect(retrying).toBeDisabled();
		await user.click(retrying);
		expect(attempts).toBe(2);

		release();
		expect(await screen.findByText(CHILD_TEXT)).toBeVisible();
	});
});
