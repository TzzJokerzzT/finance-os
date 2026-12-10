type ClassValue = string | false | null | undefined;

/**
 * Une clases sin `tailwind-merge`, que desconoce la escala `text-display…micro`
 * del sistema y descartaría la clase de tamaño al combinarla con un color.
 */
export function classes(...values: ClassValue[]): string {
	return values.filter(Boolean).join(" ");
}
