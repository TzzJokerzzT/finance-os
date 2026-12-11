// @vitest-environment node

import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";

/**
 * La convención de mensajes es un contrato del repositorio, no un detalle del
 * hook. Se comprueba ejecutando `commitlint` igual que lo ejecuta `commit-msg`
 * (`bun run commitlint --edit <archivo>`), sobre un archivo temporal.
 *
 * Así, borrar `commitlint.config.mjs`, quitar el `extends` o desactivar una
 * regla propia se nota aquí antes de que lo note el equipo en un commit.
 */

const tempDirs: string[] = [];

/** Código de salida de `commitlint` para un mensaje: 0 si lo acepta. */
async function lintMessage(message: string): Promise<number> {
	const dir = await mkdtemp(join(tmpdir(), "commitlint-"));
	tempDirs.push(dir);

	const file = join(dir, "COMMIT_EDITMSG");
	await writeFile(file, `${message}\n`);

	return new Promise<number>((resolve, reject) => {
		execFile("bun", ["run", "commitlint", "--edit", file], (error) => {
			if (!error) {
				resolve(0);
				return;
			}

			const code = (error as { code?: number | string }).code;
			if (typeof code === "number") {
				resolve(code);
				return;
			}

			// Sin código de salida no hubo veredicto (por ejemplo, `bun` no está
			// en el PATH): que falle la prueba en vez de fingir un rechazo.
			reject(error);
		});
	});
}

afterAll(async () => {
	await Promise.all(
		tempDirs.map((dir) => rm(dir, { recursive: true, force: true })),
	);
});

test("acepta las cabeceras de la convención", async () => {
	expect(
		await lintMessage("feat(auth): agregar recuperación de contraseña"),
	).toBe(0);
	expect(await lintMessage("docs: documentar los hooks")).toBe(0);
});

test("rechaza un mensaje sin tipo o sin los dos puntos", async () => {
	expect(await lintMessage("agregue el footer")).not.toBe(0);
	expect(await lintMessage("feat sin dos puntos")).not.toBe(0);
});

test("rechaza 'doc' y acepta 'docs'", async () => {
	expect(await lintMessage("doc: prueba")).not.toBe(0);
	expect(await lintMessage("docs: prueba")).toBe(0);
});

test("rechaza el punto final y la cabecera de más de 72 caracteres", async () => {
	expect(await lintMessage("feat: agregar hook.")).not.toBe(0);
	expect(await lintMessage(`feat: ${"a".repeat(70)}`)).not.toBe(0);
});
