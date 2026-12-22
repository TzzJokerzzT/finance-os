"use client";

import type { SyntheticEvent } from "react";
import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@heroui/react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/src/components/ui";
import { showToast } from "@/src/components/ui/toast";
import { IDLE_STORAGE_KEY, useIdleSession } from "@/src/hooks/use-idle-session";
import { useLogout } from "@/src/hooks/use-logout";
import { SESSION_QUERY_KEY } from "@/src/hooks/use-user";

function formatCountdown(ms: number): string {
	const totalSeconds = Math.max(0, Math.ceil(ms / 1_000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;

	return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function clearStoredDeadline(): void {
	try {
		window.localStorage.removeItem(IDLE_STORAGE_KEY);
	} catch {
		// Sin almacenamiento no hay nada que limpiar.
	}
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
 */
export function SessionIdleDialog() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const logout = useLogout();
	const loggingOutRef = useRef(false);

	const closeSession = useCallback(() => {
		if (loggingOutRef.current) {
			return;
		}

		loggingOutRef.current = true;
		logout.mutate(undefined, {
			onSettled: () => {
				queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
				clearStoredDeadline();
				router.replace("/login");
			},
			onError: () => {
				showToast("No pudimos cerrar la sesión en el servidor.", "error");
			},
		});
	}, [logout, queryClient, router]);

	const { warningOpen, remainingMs, extendSession } = useIdleSession({
		onExpire: closeSession,
	});

	return (
		<AlertDialog.Backdrop
			isOpen={warningOpen}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) {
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
							¿Seguir con la sesión abierta?
						</AlertDialog.Heading>
					</AlertDialog.Header>
					<AlertDialog.Body
						onPointerDown={stopActivityPropagation}
						onKeyDown={stopActivityPropagation}
						onTouchStart={stopActivityPropagation}
						onWheel={stopActivityPropagation}
					>
						<p>
							No hubo actividad durante 30 minutos. Tu sesión se cerrará
							automáticamente en{" "}
							<span className="num font-medium text-text-1">
								{formatCountdown(remainingMs)}
							</span>
							.
						</p>
					</AlertDialog.Body>
					<AlertDialog.Footer
						onPointerDown={stopActivityPropagation}
						onKeyDown={stopActivityPropagation}
						onTouchStart={stopActivityPropagation}
						onWheel={stopActivityPropagation}
					>
						<Button tone="secondary" onClick={extendSession}>
							Seguir en la sesión
						</Button>
						<Button
							tone="danger"
							onClick={closeSession}
							isLoading={logout.isPending}
						>
							Cerrar sesión ahora
						</Button>
					</AlertDialog.Footer>
				</AlertDialog.Dialog>
			</AlertDialog.Container>
		</AlertDialog.Backdrop>
	);
}
