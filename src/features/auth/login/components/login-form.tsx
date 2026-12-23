"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";

import { AuthField } from "@/src/components/auth";
import { Button } from "@/src/components/ui";
import { LazyMotionTag } from "@/src/components/ui/animation";
import { showToast } from "@/src/components/ui/toast";
import { clearIdleDeadline } from "@/src/hooks/use-idle-session";
import { SESSION_QUERY_KEY } from "@/src/hooks/use-user";

import { useLogin } from "../hooks/use-login";
import { DEFAULT_VALUES } from "../utils/constants";
import { toLoginPayload } from "../utils/login-payload";
import { loginSchema } from "../utils/login-schema";
import { LOGIN_FIELDS, type LoginValues } from "../utils/types";

export function LoginForm() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { control, handleSubmit, setError, reset } = useForm<LoginValues>({
		resolver: valibotResolver(loginSchema),
		criteriaMode: "all",
		defaultValues: DEFAULT_VALUES,
	});

	const login = useLogin();

	const isBusy = login.isPending;

	const handleRecovery = () => {
		showToast(
			"La recuperación de contraseña todavía no está disponible.",
			"error",
			{ title: "Recuperación de contraseña" },
		);
	};

	const onSubmit = (values: LoginValues) => {
		if (isBusy) {
			return;
		}

		login.mutate(toLoginPayload(values), {
			onSuccess: () => {
				// Un 401 previo de /me queda cacheado y la guarda redirigiría al
				// login al entrar al dashboard; se descarta para consultar de nuevo.
				queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
				// La sesión nueva arranca su propia ventana de inactividad.
				reset(DEFAULT_VALUES);
				clearIdleDeadline();
				showToast("Sesión iniciada correctamente", "success");
				router.replace("/dashboard");
			},
			onError: (error) => {
				// El hook ya tradujo la respuesta: aquí solo se reparte.
				showToast(error.message || "Error al iniciar sesión", "error");
				for (const field of LOGIN_FIELDS) {
					const message = error.fieldErrors[field];
					if (message) {
						setError(field, { type: "server", message });
					}
				}
			},
		});
	};

	return (
		<LazyMotionTag
			initial={{ opacity: 0, x: 20 }}
			animate={{ opacity: 1, x: 0 }}
			transition={{ duration: 0.5 }}
			tag="form"
			noValidate
			aria-busy={isBusy}
			onSubmit={handleSubmit(onSubmit)}
			className="flex flex-col gap-s-5"
		>
			<div>
				<h1 className="text-page text-text-1">Entrar</h1>
				<p className="mt-1.5 text-body text-text-2">
					Usa el correo con el que creaste tu cuenta.
				</p>
			</div>

			<div className="flex flex-col gap-s-4">
				<Controller
					control={control}
					name="email"
					render={({ field, fieldState }) => (
						<AuthField
							label="Email"
							name={field.name}
							autoComplete="email"
							placeholder="nombre@dominio.co"
							value={field.value}
							onChange={field.onChange}
							error={fieldState.error?.message}
							isDisabled={isBusy}
							inputRef={field.ref}
						/>
					)}
				/>

				<div className="flex flex-col gap-s-1">
					<Controller
						control={control}
						name="password"
						render={({ field, fieldState }) => (
							<AuthField
								label="Contraseña"
								name={field.name}
								type="password"
								autoComplete="current-password"
								placeholder="Escribe tu contraseña"
								revealable
								value={field.value}
								onChange={field.onChange}
								error={fieldState.error?.message}
								isDisabled={isBusy}
								inputRef={field.ref}
							/>
						)}
					/>

					<div className="flex justify-end">
						<button
							type="button"
							onClick={handleRecovery}
							className="text-small text-text-2 underline decoration-border-strong underline-offset-2 hover:text-text-1 hover:decoration-accent"
						>
							¿Olvidaste tu contraseña?
						</button>
					</div>
				</div>
			</div>

			<Button type="submit" isLoading={isBusy} className="w-full">
				Entrar
			</Button>

			{/* <AuthNotice */}
			{/* 	message={status === "idle" ? undefined : AUTH_NOTICE} */}
			{/* 	busyReason={isBusy ? BUSY_REASON : undefined} */}
			{/* /> */}

			<p className="text-center text-body text-text-2">
				¿No tienes cuenta?{" "}
				<Link
					href="/register"
					className="text-text-1 underline decoration-border-strong underline-offset-2 hover:decoration-accent"
				>
					Crear una cuenta
				</Link>
			</p>
		</LazyMotionTag>
	);
}
