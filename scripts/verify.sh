#!/usr/bin/env sh
#
# Verificación compartida por los git hooks.
#
#   sh scripts/verify.sh commit   lint, typecheck y test
#   sh scripts/verify.sh push     lo anterior más build
#
# Un solo lugar donde se enumeran los pasos: así `pre-push` no puede quedar
# por debajo de `pre-commit` cuando alguien añada una comprobación nueva.
# Los hooks no sustituyen al CI: `git commit --no-verify` los salta, así que
# `.github/workflows/ci.yml` sigue siendo la autoridad y repite los pasos por
# su cuenta.
set -e

case "$1" in
	commit) steps="lint typecheck test" ;;
	push) steps="lint typecheck test build" ;;
	*)
		# Un argumento desconocido es un error de programación del hook, no un
		# modo por defecto: caer aquí con `push` mal escrito saltaría el build
		# sin que nadie lo notara.
		printf 'uso: sh scripts/verify.sh commit|push\n' >&2
		exit 2
		;;
esac

for step in $steps; do
	printf '\n▸ bun run %s\n' "$step"
	bun run "$step"
done

printf '\n✓ todo en verde (%s)\n' "$steps"
