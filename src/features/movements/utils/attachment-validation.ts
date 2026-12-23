/**
 * Validaciones de cliente para adjuntos de movimientos (S5).
 *
 * Replican la política del backend como defensa en profundidad antes de pedir
 * la URL prefirmada y subir el archivo. El backend sigue siendo la autoridad:
 * en `confirm` valida firmas mágicas, escanea PDF activos, re-codifica
 * imágenes con `sharp` y borra el objeto rechazado.
 */

export const ALLOWED_ATTACHMENT_CONTENT_TYPES = [
	"image/jpeg",
	"image/png",
	"image/webp",
	"application/pdf",
] as const;

export type AllowedAttachmentContentType =
	(typeof ALLOWED_ATTACHMENT_CONTENT_TYPES)[number];

export const MAX_ATTACHMENT_SIZE_BYTES = 10_485_760;
export const MAX_ATTACHMENTS_PER_TRANSACTION = 5;
export const MAX_ATTACHMENT_FILENAME_LENGTH = 255;

export const ATTACHMENT_ACCEPT_ATTRIBUTE =
	".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf";

export const ATTACHMENT_MESSAGES = {
	emptyFile: "El archivo está vacío.",
	tooLarge: "El archivo supera el tamaño máximo permitido.",
	unsupportedType: "El tipo de archivo no está permitido.",
	extensionMismatch: "La extensión del archivo no coincide con su tipo.",
	invalidFilename: "El nombre del archivo no es válido.",
	invalidContent:
		"El contenido del archivo no coincide con su tipo o está dañado.",
	malicious:
		"El archivo contiene contenido potencialmente peligroso y no se puede subir.",
	limitExceeded: "Alcanzaste el máximo de 5 adjuntos para este movimiento.",
	invalidDownloadUrl:
		"No pudimos abrir la descarga del adjunto. Inténtalo de nuevo.",
} as const;

export type AttachmentValidationCode =
	| "EMPTY_FILE"
	| "FILE_TOO_LARGE"
	| "ATTACHMENT_LIMIT_EXCEEDED"
	| "INVALID_FILENAME"
	| "UNSUPPORTED_FILE_TYPE"
	| "EXTENSION_MISMATCH"
	| "INVALID_FILE_CONTENT"
	| "MALICIOUS_FILE_DETECTED";

export interface AttachmentValidationError {
	code: AttachmentValidationCode;
	message: string;
}

export interface ValidateAttachmentOptions {
	existingCount?: number;
	maxAttachments?: number;
	maxSizeBytes?: number;
}

const EXTENSIONS_BY_TYPE: Record<AllowedAttachmentContentType, string[]> = {
	"image/jpeg": [".jpg", ".jpeg"],
	"image/png": [".png"],
	"image/webp": [".webp"],
	"application/pdf": [".pdf"],
};

type DetectedSignature =
	| AllowedAttachmentContentType
	| "executable"
	| "archive"
	| "markup";

function startsWith(bytes: Uint8Array, prefix: number[]): boolean {
	return prefix.every((value, index) => bytes[index] === value);
}

function startsWithText(bytes: Uint8Array, token: string): boolean {
	const slice = bytes.slice(0, token.length);
	const text = String.fromCharCode(...slice).toLowerCase();

	return text === token;
}

/** Firma real por bytes; nunca confía en la extensión ni en el MIME. */
export function detectAttachmentSignature(
	bytes: Uint8Array,
): DetectedSignature | null {
	if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
		return "image/jpeg";
	}

	if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
		return "image/png";
	}

	if (
		startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
		String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
	) {
		return "image/webp";
	}

	if (startsWithText(bytes, "%pdf-")) {
		return "application/pdf";
	}

	if (
		startsWith(bytes, [0x4d, 0x5a]) ||
		startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46])
	) {
		return "executable";
	}

	if (
		startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
		startsWith(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
		startsWith(bytes, [0x50, 0x4b, 0x07, 0x08])
	) {
		return "archive";
	}

	const markup = ["<svg", "<?xml", "<html", "<!doctype", "<script", "#!"];
	if (markup.some((token) => startsWithText(bytes, token))) {
		return "markup";
	}

	return null;
}

function validateFilename(name: string): boolean {
	const trimmed = name.trim();

	if (
		trimmed.length === 0 ||
		trimmed.length > MAX_ATTACHMENT_FILENAME_LENGTH ||
		trimmed !== name
	) {
		return false;
	}

	// biome-ignore lint/suspicious/noControlCharactersInRegex: rechazar controles es intencional
	return !/[\\/\u0000-\u001f]/.test(trimmed);
}

function extensionOf(name: string): string {
	const dot = name.lastIndexOf(".");

	return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

function fail(
	code: AttachmentValidationCode,
	message: string,
): AttachmentValidationError {
	return { code, message };
}

/**
 * Valida un archivo antes de subirlo. Devuelve `null` si pasa o el primer
 * error encontrado. Orden: vacío, tamaño, límite, nombre, tipo, extensión y
 * firma mágica.
 */
export async function validateAttachmentFile(
	file: File,
	options: ValidateAttachmentOptions = {},
): Promise<AttachmentValidationError | null> {
	const maxSizeBytes = options.maxSizeBytes ?? MAX_ATTACHMENT_SIZE_BYTES;
	const maxAttachments =
		options.maxAttachments ?? MAX_ATTACHMENTS_PER_TRANSACTION;
	const existingCount = options.existingCount ?? 0;

	if (file.size <= 0) {
		return fail("EMPTY_FILE", ATTACHMENT_MESSAGES.emptyFile);
	}

	if (file.size > maxSizeBytes) {
		return fail("FILE_TOO_LARGE", ATTACHMENT_MESSAGES.tooLarge);
	}

	if (existingCount >= maxAttachments) {
		return fail("ATTACHMENT_LIMIT_EXCEEDED", ATTACHMENT_MESSAGES.limitExceeded);
	}

	if (!validateFilename(file.name)) {
		return fail("INVALID_FILENAME", ATTACHMENT_MESSAGES.invalidFilename);
	}

	const contentType = file.type.toLowerCase() as AllowedAttachmentContentType;
	if (
		!(ALLOWED_ATTACHMENT_CONTENT_TYPES as readonly string[]).includes(
			contentType,
		)
	) {
		return fail("UNSUPPORTED_FILE_TYPE", ATTACHMENT_MESSAGES.unsupportedType);
	}

	const extension = extensionOf(file.name);
	if (!EXTENSIONS_BY_TYPE[contentType].includes(extension)) {
		return fail("EXTENSION_MISMATCH", ATTACHMENT_MESSAGES.extensionMismatch);
	}

	const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
	const detected = detectAttachmentSignature(head);

	if (
		detected === "executable" ||
		detected === "archive" ||
		detected === "markup"
	) {
		return fail("MALICIOUS_FILE_DETECTED", ATTACHMENT_MESSAGES.malicious);
	}

	if (detected !== contentType) {
		return fail("INVALID_FILE_CONTENT", ATTACHMENT_MESSAGES.invalidContent);
	}

	return null;
}

/** Tamaño legible en español: B, KB o MB con un decimal como máximo. */
export function formatAttachmentSize(sizeBytes: number): string {
	if (sizeBytes < 1024) {
		return `${sizeBytes} B`;
	}

	const kilobytes = sizeBytes / 1024;
	if (kilobytes < 1024) {
		return `${kilobytes.toFixed(1).replace(".", ",")} KB`;
	}

	return `${(kilobytes / 1024).toFixed(1).replace(".", ",")} MB`;
}
