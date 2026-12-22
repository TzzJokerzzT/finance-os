"use client";

import type { SyntheticEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@heroui/react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import {
	clearIdleDeadline,
	IDLE_TIMEOUT_MS,
	useIdleSession,
} from "@/src/hooks/use-idle-session";
import { useLogout } from "@/src/hooks/use-logout";
import { SESSION_QUERY_KEY, useCurrentUser } from "@/src/hooks/use-user";

const RENEW_ERROR = "No pudimos renovar la sesión en el servidor.";

function formatIdleMinutes(timeoutMs: number): string {
	const minutes = Math.max(1, Math.round(timeoutMs / 60_000));
	return `${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
}

function formatCountdown(ms: number): string {
	const totalSeconds = Math.max(0, Math.ceil(ms / 1_000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;

	return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function stopActivityPropagation(event: SyntheticEvent): void {
	// Los eventos dentro del diálogo no deben renovar el deadline ni cerrarlo
	// antes de que el usuario elija una acción.
	event.stopPropagation();
}

/**
 * Aviso de inactividad de la sesión: muestra una cuenta regresiva durante los
 * últimos 2 minutos y, al expirar o pulsar «Cerrar sesión ahora», revoca la
 * sesión en el servidor y redirige a `/login`.
 *
 * Si el logout falla, el modal sigue abierto (en estado expirado) con la
 * opción de reintentar; no se simula un cierre que el servidor no confirmó.
 */
export function SessionIdleDialog() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const logout = useLogout();
	const { data: session, refetch } = useCurrentUser();
	const loggingOutRef = useRef(false);
	const [logoutFailed, setLogoutFailed] = useState(false);
	const timeoutMs = session?.idleTimeoutSeconds
		? session.idleTimeoutSeconds * 1_000
		: undefined;
	const idleMinutes = formatIdleMinutes(timeoutMs ?? IDLE_TIMEOUT_MS);

	const closeSession = useCallback(() => {
		if (loggingOutRef.current) {
			return;
		}

		loggingOutRef.current = true;
		setLogoutFailed(false);
		logout.mutate(undefined, {
			onSuccess: () => {
				void queryClient.cancelQueries({ queryKey: SESSION_QUERY_KEY });
				queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
				clearIdleDeadline();
				router.replace("/login");
			},
			onError: () => {
				// El servidor no revocó la sesión: se conserva la sesión local y
				// el modal queda abierto para reintentar.
				loggingOutRef.current = false;
				setLogoutFailed(true);
				showToast("No pudimos cerrar la sesión en el servidor.", "error");
			},
		});
	}, [logout, queryClient, router]);

	const renewSession = useCallback(() => {
		return refetch({ cancelRefetch: false }).then(
			(result) => {
				if (result.isError) {
					showToast(RENEW_ERROR, "error");
				}
			},
			() => {
				showToast(RENEW_ERROR, "error");
			},
		);
	}, [refetch]);

	const { warningOpen, expired, remainingMs, extendSession } = useIdleSession({
		expiresAt: session?.expiresAt ?? null,
		timeoutMs,
		onExpire: closeSession,
		onRenew: renewSession,
	});
	const dialogOpen = warningOpen || expired;

	return (
		<AlertDialog.Backdrop
			isOpen={dialogOpen}
			onOpenChange={(nextOpen) => {
				if (
					!nextOpen &&
					!expired &&
					!logout.isPending &&
					!loggingOutRef.current
				) {
					extendSession();
				}
			}}
		>
			<AlertDialog.Container placement="center">
				<AlertDialog.Dialog className="sm:max-w-[420px]">
					<AlertDialog.Header
						onPointerDown={stopActivityPropagation}
						onKeyDown={stopActivityPropagation}
						onTouchStart={stopActivityPropagation}
						onWheel={stopActivityPropagation}
					>
						<AlertDialog.Icon status="warning" />
						<AlertDialog.Heading>
							{expired ? "Tu sesión expiró" : "¿Seguir con la sesión abierta?"}
						</AlertDialog.Heading>
					</AlertDialog.Header>
					<AlertDialog.Body
						onPointerDown={stopActivityPropagation}
						onKeyDown={stopActivityPropagation}
						onTouchStart={stopActivityPropagation}
						onWheel={stopActivityPropagation}
					>
						{expired ? (
							<>
								<p>
									Pasaron {idleMinutes} sin actividad y la sesión debe cerrarse.
								</p>
								<p>
									{logoutFailed
										? "No pudimos cerrarla en el servidor. Revisa tu conexión e inténtalo de nuevo."
										: "Cerrando la sesión en el servidor…"}
								</p>
							</>
						) : (
							<p>
								No hubo actividad durante {idleMinutes}. Tu sesión se cerrará
								automáticamente en{" "}
								<span className="num font-medium text-text-1">
									{formatCountdown(remainingMs)}
								</span>
								.
							</p>
						)}
					</AlertDialog.Body>
					<AlertDialog.Footer
						onPointerDown={stopActivityPropagation}
						onKeyDown={stopActivityPropagation}
						onTouchStart={stopActivityPropagation}
						onWheel={stopActivityPropagation}
					>
						{expired ? (
							<Button
								tone="primary"
								onClick={closeSession}
								isLoading={logout.isPending}
								isDisabled={logout.isPending}
							>
								Reintentar cierre de sesión
							</Button>
						) : (
							<>
								<Button
									tone="secondary"
									onClick={extendSession}
									isDisabled={logout.isPending}
								>
									Seguir en la sesión
								</Button>
								<Button
									tone="danger"
									onClick={closeSession}
									isLoading={logout.isPending}
									isDisabled={logout.isPending}
								>
									Cerrar sesión ahora
								</Button>
							</>
						)}
					</AlertDialog.Footer>
				</AlertDialog.Dialog>
			</AlertDialog.Container>
		</AlertDialog.Backdrop>
	);
}
