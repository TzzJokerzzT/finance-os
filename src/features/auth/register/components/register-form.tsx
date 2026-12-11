"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Checkbox } from "@heroui/react";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Controller, useForm } from "react-hook-form";

import { AuthField, AuthFieldError, AuthNotice } from "@/src/components/auth";
import { Button } from "@/src/components/ui";
import { LazyMotionTag } from "@/src/components/ui/animation";
import { showToast } from "@/src/components/ui/toast";

import { useRegister } from "../hooks/use-register";
import { BUSY_REASON, DEFAULT_VALUES } from "../utils/constants";
import { REGISTER_FIELDS } from "../utils/register-api-errors";
import { toRegisterPayload } from "../utils/register-payload";
import { registerSchema } from "../utils/register-schema";
import { passwordStrength, type RegisterValues } from "../utils/validation";
import { PasswordStrengthMeter } from "./password-strength";

/**
 * Formulario de registro sobre react-hook-form + valibot.
 *
 * Las reglas y los mensajes salen de `registerSchema`; este componente conecta
 * los campos, muestra el requisito y la fuerza de la contraseña en texto, y
 * envía el cuerpo de S1 con la mutación de `useRegister`. Un envío inválido
 * nunca llega a la red: el resolver lo detiene antes. Con éxito navega a
 * `/login`; con error del backend, cada error de campo se pinta en su campo y
 * lo demás en el aviso en línea.
 */
export function RegisterForm() {
	const router = useRouter();
	const { control, handleSubmit, watch, setError, reset } =
		useForm<RegisterValues>({
			resolver: valibotResolver(registerSchema),
			// «all» deja que valibot emita también el error de confirmación cuando
			// otro campo es inválido: con «firstError» el pipe se corta antes.
			criteriaMode: "all",
			defaultValues: DEFAULT_VALUES,
		});

	const register = useRegister();
	const [notice, setNotice] = useState<string | undefined>(undefined);

	const isBusy = register.isPending;
	const password = watch("password");

	/** Editar después de un fallo descarta el aviso general anterior. */
	function changeField<T>(onFieldChange: (value: T) => void, value: T) {
		onFieldChange(value);
		setNotice(undefined);
	}

	function onSubmit(values: RegisterValues) {
		// Mientras la petición está en vuelo no se envía una segunda vez.
		if (isBusy) {
			return;
		}

		register.mutate(toRegisterPayload(values), {
			onSuccess: () => {
				reset(DEFAULT_VALUES);
				setNotice(undefined);
				showToast("Cuenta creada correctamente", "success");
				router.replace("/login");
			},
			onError: (error) => {
				// El hook ya tradujo la respuesta: aquí solo se reparte.
				showToast(error.message || "Error al registrar el usuario", "error");
				for (const field of REGISTER_FIELDS) {
					const message = error.fieldErrors[field];
					if (message) {
						setError(field, { type: "server", message });
					}
				}

				setNotice(error.message);
			},
		});
	}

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

			<p className="text-center text-body text-text-2">
				¿Ya tienes cuenta?{" "}
				<Link
					href="/login"
					className="text-text-1 underline decoration-border-strong underline-offset-2 hover:decoration-accent"
				>
					Entrar
				</Link>
			</p>
		</LazyMotionTag>
	);
}
