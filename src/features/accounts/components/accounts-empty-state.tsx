import { Button, Panel } from "@/src/components/ui";

/** Estado vacío del listado: explica qué hacer y ofrece crear la primera cuenta. */
export function AccountsEmptyState({ onCreate }: { onCreate: () => void }) {
	return (
		<Panel
			as="section"
			className="flex flex-col items-center gap-s-3 py-s-8 text-center"
		>
			<h3 className="text-card text-text-1">Aún no tienes cuentas</h3>
			<p className="max-w-md text-body text-text-2">
				Crea tu primera cuenta para empezar a seguir su saldo dentro del
				workspace.
			</p>
			<Button onClick={onCreate}>Crear mi primera cuenta</Button>
		</Panel>
	);
}
