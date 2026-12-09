"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Checkbox } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Controller, useForm } from "react-hook-form";

import { AuthField, AuthFieldError, AuthNotice } from "@/src/components/auth";
import { Button } from "@/src/components/ui";

import { registerSchema } from "../utils/register-schema";
import { passwordStrength, type RegisterValues } from "../utils/validation";
import { PasswordStrengthMeter } from "./password-strength";

/** Copy exacto de la especificación: la autenticación no se simula. */
const AUTH_NOTICE = "La autenticación se conecta en E1-H1.";

const BUSY_REASON =
	"Los campos están deshabilitados mientras se envía el formulario.";

/** La comprobación es local: estos tiempos solo hacen visible el estado. */
const VALIDATING_MS = 300;
const LOADING_MS = 900;

type Status = "idle" | "validating" | "loading" | "notice";

const DEFAULT_VALUES: RegisterValues = {
	fullName: "",
	email: "",
	password: "",
	confirmPassword: "",
	acceptedTerms: false,
};

/**
 * Formulario de registro sobre react-hook-form + valibot.
 *
 * Las reglas y los mensajes salen de `registerSchema`; este componente solo
 * conecta los campos, muestra el requisito y la fuerza de la contraseña en
 * texto, y recorre los estados normal → validando → cargando → aviso. Al
 * enviar con errores, react-hook-form lleva el foco al primer campo inválido por
 * el orden de registro. No hay llamada de red, ni sesión, ni redirección.
 */
export function RegisterForm() {
	const { control, handleSubmit, watch } = useForm<RegisterValues>({
		resolver: valibotResolver(registerSchema),
		// «all» deja que valibot emita también el error de confirmación cuando
		// otro campo es inválido: con «firstError» el pipe se corta antes.
		criteriaMode: "all",
		defaultValues: DEFAULT_VALUES,
	});

	const [status, setStatus] = useState<Status>("idle");

	const isBusy = status === "validating" || status === "loading";
	const password = watch("password");

	useEffect(() => {
		if (status === "validating") {
			const timer = window.setTimeout(
				() => setStatus("loading"),
				VALIDATING_MS,
			);
			return () => window.clearTimeout(timer);
		}

		if (status === "loading") {
			const timer = window.setTimeout(() => setStatus("notice"), LOADING_MS);
			return () => window.clearTimeout(timer);
		}

		return undefined;
	}, [status]);

	/** Editar después del aviso devuelve el formulario a su estado normal. */
	function changeField<T>(onFieldChange: (value: T) => void, value: T) {
		onFieldChange(value);
		setStatus((current) => (current === "notice" ? "idle" : current));
	}

	function onSubmit() {
		if (isBusy) {
			return;
		}

		setStatus("validating");
	}

	function onInvalid() {
		setStatus("idle");
	}

	return (
		<form
			noValidate
			aria-busy={isBusy}
			onSubmit={handleSubmit(onSubmit, onInvalid)}
			className="flex flex-col gap-s-5"
		>
			<div>
				<h1 className="text-page text-text-1">Crear cuenta</h1>
				<p className="mt-1.5 text-body text-text-2">
					Empieza a registrar tus finanzas en pesos colombianos.
				</p>
			</div>

			<div className="flex flex-col gap-s-4">
				<Controller
					control={control}
					name="fullName"
					render={({ field, fieldState }) => (
						<AuthField
							label="Nombre completo"
							name={field.name}
							autoComplete="name"
							placeholder="Nombre y apellido"
							value={field.value}
							onChange={(value) => changeField(field.onChange, value)}
							error={fieldState.error?.message}
							isDisabled={isBusy}
							inputRef={field.ref}
						/>
					)}
				/>

				<Controller
					control={control}
					name="email"
					render={({ field, fieldState }) => (
						<AuthField
							label="Correo"
							name={field.name}
							type="email"
							autoComplete="email"
							placeholder="nombre@dominio.co"
							value={field.value}
							onChange={(value) => changeField(field.onChange, value)}
							error={fieldState.error?.message}
							isDisabled={isBusy}
							inputRef={field.ref}
						/>
					)}
				/>

				<Controller
					control={control}
					name="password"
					render={({ field, fieldState }) => (
						<div className="flex flex-col gap-s-2">
							<AuthField
								label="Contraseña"
								name={field.name}
								type="password"
								autoComplete="new-password"
								placeholder="Crea una contraseña"
								revealable
								value={field.value}
								onChange={(value) => changeField(field.onChange, value)}
								error={fieldState.error?.message}
								isDisabled={isBusy}
								inputRef={field.ref}
							/>
							<PasswordStrengthMeter strength={passwordStrength(password)} />
						</div>
					)}
				/>

				<Controller
					control={control}
					name="confirmPassword"
					render={({ field, fieldState }) => (
						<AuthField
							label="Confirmar contraseña"
							name={field.name}
							type="password"
							autoComplete="new-password"
							placeholder="Repite la contraseña"
							revealable
							value={field.value}
							onChange={(value) => changeField(field.onChange, value)}
							error={fieldState.error?.message}
							isDisabled={isBusy}
							inputRef={field.ref}
						/>
					)}
				/>

				<Controller
					control={control}
					name="acceptedTerms"
					render={({ field, fieldState }) => (
						<Checkbox
							name={field.name}
							inputRef={field.ref}
							isSelected={field.value}
							onChange={(selected) => changeField(field.onChange, selected)}
							isDisabled={isBusy}
							isInvalid={Boolean(fieldState.error)}
							isRequired
							className="items-start"
						>
							<Checkbox.Content className="text-small text-text-2">
								<Checkbox.Control>
									<Checkbox.Indicator />
								</Checkbox.Control>
								Acepto los términos y la política de datos
							</Checkbox.Content>
							{fieldState.error ? (
								<AuthFieldError>{fieldState.error.message}</AuthFieldError>
							) : null}
						</Checkbox>
					)}
				/>
			</div>

			<Button type="submit" isLoading={isBusy} className="w-full">
				Crear cuenta
			</Button>

			<AuthNotice
				message={status === "idle" ? undefined : AUTH_NOTICE}
				busyReason={isBusy ? BUSY_REASON : undefined}
			/>

			<p className="text-center text-body text-text-2">
				¿Ya tienes cuenta?{" "}
				<Link
					href="/login"
					className="text-text-1 underline decoration-border-strong underline-offset-2 hover:decoration-accent"
				>
					Entrar
				</Link>
			</p>
		</form>
	);
}
