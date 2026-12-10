"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";

import { AuthField, AuthNotice } from "@/src/components/auth";
import { Button } from "@/src/components/ui";

import {
	firstInvalidField,
	type LoginErrors,
	validateLogin,
} from "../utils/validation";

/** Copy exacto de la especificación: la autenticación no se simula. */
const AUTH_NOTICE = "La autenticación se conecta en E1-H1.";

const BUSY_REASON =
	"Los campos están deshabilitados mientras se envía el formulario.";

/** La comprobación es local: estos tiempos solo hacen visible el estado. */
const VALIDATING_MS = 300;
const LOADING_MS = 900;

type Status = "idle" | "validating" | "loading" | "notice";

/**
 * Formulario de acceso. Valida con las funciones puras de `utils/validation` y
 * recorre los estados normal → validando → cargando → aviso. No hay llamada de
 * red, ni sesión, ni redirección: con datos válidos el aviso en línea dice que
 * la autenticación se conecta en E1-H1.
 */
export function LoginForm() {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [errors, setErrors] = useState<LoginErrors>({});
	const [status, setStatus] = useState<Status>("idle");

	const emailRef = useRef<HTMLInputElement>(null);
	const passwordRef = useRef<HTMLInputElement>(null);
	const inputRefs = { email: emailRef, password: passwordRef };

	const isBusy = status === "validating" || status === "loading";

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

	function resetStatusFromNotice() {
		if (status === "notice") {
			setStatus("idle");
		}
	}

	function handleEmailChange(value: string) {
		setEmail(value);
		setErrors((current) => ({ ...current, email: undefined }));
		resetStatusFromNotice();
	}

	function handlePasswordChange(value: string) {
		setPassword(value);
		setErrors((current) => ({ ...current, password: undefined }));
		resetStatusFromNotice();
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (isBusy) {
			return;
		}

		const nextErrors = validateLogin({ email, password });
		setErrors(nextErrors);

		const invalid = firstInvalidField(nextErrors);

		if (invalid) {
			setStatus("idle");
			inputRefs[invalid].current?.focus();
			return;
		}

		setStatus("validating");
	}

	function handleRecovery() {
		if (!isBusy) {
			setStatus("notice");
		}
	}

	return (
		<form
			noValidate
			aria-busy={isBusy}
			onSubmit={handleSubmit}
			className="flex flex-col gap-s-5"
		>
			<div>
				<h1 className="text-page text-text-1">Entrar</h1>
				<p className="mt-1.5 text-body text-text-2">
					Usa el correo con el que creaste tu cuenta.
				</p>
			</div>

			<div className="flex flex-col gap-s-4">
				<AuthField
					label="Correo"
					name="email"
					type="email"
					autoComplete="email"
					placeholder="nombre@dominio.co"
					value={email}
					onChange={handleEmailChange}
					error={errors.email}
					isDisabled={isBusy}
					inputRef={emailRef}
				/>

				<div className="flex flex-col gap-s-1">
					<AuthField
						label="Contraseña"
						name="password"
						type="password"
						autoComplete="current-password"
						placeholder="Tu contraseña"
						revealable
						value={password}
						onChange={handlePasswordChange}
						error={errors.password}
						isDisabled={isBusy}
						inputRef={passwordRef}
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

			<AuthNotice
				message={status === "idle" ? undefined : AUTH_NOTICE}
				busyReason={isBusy ? BUSY_REASON : undefined}
			/>

			<p className="text-center text-body text-text-2">
				¿No tienes cuenta?{" "}
				<Link
					href="/register"
					className="text-text-1 underline decoration-border-strong underline-offset-2 hover:decoration-accent"
				>
					Crear una cuenta
				</Link>
			</p>
		</form>
	);
}
