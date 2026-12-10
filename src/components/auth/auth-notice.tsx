/**
 * Aviso en línea de los formularios de acceso. La región `aria-live` existe
 * desde el primer render (aunque esté vacía) para que el navegador anuncie el
 * texto cuando aparece; el motivo de los campos deshabilitados se lee en la
 * segunda línea, junto al estado de carga del botón.
 */
export function AuthNotice({
	message,
	busyReason,
	className,
}: {
	message?: string;
	busyReason?: string;
	className?: string;
}) {
	return (
		<div aria-live="polite" className={className}>
			{message ? (
				<div className="rounded-input border border-border bg-surface-1 px-s-3 py-s-2">
					<p className="text-small text-text-1">{message}</p>
					{busyReason ? (
						<p className="mt-s-1 text-micro text-text-3">{busyReason}</p>
					) : null}
				</div>
			) : null}
		</div>
	);
}
