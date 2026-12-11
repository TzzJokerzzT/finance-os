/**
 * Convención de mensajes de commit, verificada por el hook `commit-msg`.
 *
 * El formato es Conventional Commits: `tipo(alcance opcional): asunto`.
 * Tipos permitidos (los de `@commitlint/config-conventional`):
 *
 *   build     cambios en el sistema de build o dependencias
 *   chore     tareas de mantenimiento que no tocan código de producción
 *   ci        cambios en la configuración de integración continua
 *   docs      documentación
 *   feat      funcionalidad nueva
 *   fix       corrección de un defecto
 *   perf      mejora de rendimiento
 *   refactor  reescritura sin cambiar el comportamiento
 *   revert    reverso de un commit anterior
 *   style     formato, espacios, punto y coma; sin cambios de comportamiento
 *   test      pruebas nuevas o corregidas
 *
 * No se enumeran aquí: se heredan del preset para no duplicar su contrato y
 * quedar desincronizados cuando el preset cambie. Se añaden reglas propias
 * solo cuando aportan algo que el preset no cubre.
 *
 * @type {import("@commitlint/types").UserConfig}
 */
export default {
	extends: ["@commitlint/config-conventional"],
	rules: {
		// El asunto describe el cambio, no la intención del autor: se rechaza
		// el punto final, que casi siempre llega por inercia.
		"subject-full-stop": [2, "never", "."],
		// Un asunto de más de 72 caracteres se corta en `git log --oneline` y
		// en las listas de GitHub.
		"header-max-length": [2, "always", 72],
	},
};
