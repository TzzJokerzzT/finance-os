import { describe, expect, test } from "vitest";

import {
	ALLOWED_ATTACHMENT_CONTENT_TYPES,
	ATTACHMENT_ACCEPT_ATTRIBUTE,
	ATTACHMENT_MESSAGES,
	formatAttachmentSize,
	MAX_ATTACHMENT_SIZE_BYTES,
	MAX_ATTACHMENTS_PER_TRANSACTION,
	validateAttachmentFile,
} from "./attachment-validation";

const JPEG_BYTES = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46];
const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP_BYTES = [
	0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
];
const PDF_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37];
const ZIP_BYTES = [0x50, 0x4b, 0x03, 0x04, 0x14, 0x00];
const MZ_BYTES = [0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00];

function fileFrom(
	name: string,
	type: string,
	bytes: number[],
	size?: number,
): File {
	const file = new File([new Uint8Array(bytes)], name, { type });

	if (size === undefined) {
		return file;
	}

	Object.defineProperty(file, "size", { value: size });

	return file;
}

describe("validateAttachmentFile (S5)", () => {
	test("acepta JPEG, PNG, WebP y PDF con firma coherente", async () => {
		const valid = [
			fileFrom("factura.jpg", "image/jpeg", JPEG_BYTES),
			fileFrom("factura.jpeg", "image/jpeg", JPEG_BYTES),
			fileFrom("foto.png", "image/png", PNG_BYTES),
			fileFrom("captura.webp", "image/webp", WEBP_BYTES),
			fileFrom("soporte.pdf", "application/pdf", PDF_BYTES),
		];

		for (const file of valid) {
			await expect(validateAttachmentFile(file)).resolves.toBeNull();
		}
	});

	test("rechaza tipos no permitidos con el mensaje del contrato", async () => {
		const file = fileFrom("script.svg", "image/svg+xml", [0x3c, 0x73]);

		await expect(validateAttachmentFile(file)).resolves.toEqual({
			code: "UNSUPPORTED_FILE_TYPE",
			message: ATTACHMENT_MESSAGES.unsupportedType,
		});
		expect(ATTACHMENT_MESSAGES.unsupportedType).toBe(
			"El tipo de archivo no está permitido.",
		);
	});

	test("rechaza extensión que no corresponde al tipo declarado", async () => {
		const file = fileFrom("factura.png", "image/jpeg", JPEG_BYTES);

		await expect(validateAttachmentFile(file)).resolves.toEqual({
			code: "EXTENSION_MISMATCH",
			message: ATTACHMENT_MESSAGES.extensionMismatch,
		});
	});

	test("rechaza archivos que superan el tamaño permitido", async () => {
		const file = fileFrom("grande.pdf", "application/pdf", PDF_BYTES, 11);

		await expect(
			validateAttachmentFile(file, { maxSizeBytes: 10 }),
		).resolves.toEqual({
			code: "FILE_TOO_LARGE",
			message: ATTACHMENT_MESSAGES.tooLarge,
		});
		expect(ATTACHMENT_MESSAGES.tooLarge).toBe(
			"El archivo supera el tamaño máximo permitido.",
		);
		expect(MAX_ATTACHMENT_SIZE_BYTES).toBe(10_485_760);
	});

	test("rechaza archivos vacíos", async () => {
		const file = fileFrom("vacio.pdf", "application/pdf", [], 0);

		await expect(validateAttachmentFile(file)).resolves.toEqual({
			code: "EMPTY_FILE",
			message: ATTACHMENT_MESSAGES.emptyFile,
		});
	});

	test("rechaza cuando ya se alcanzó el máximo de adjuntos", async () => {
		const file = fileFrom("soporte.pdf", "application/pdf", PDF_BYTES);

		await expect(
			validateAttachmentFile(file, { existingCount: 5 }),
		).resolves.toEqual({
			code: "ATTACHMENT_LIMIT_EXCEEDED",
			message: ATTACHMENT_MESSAGES.limitExceeded,
		});
		expect(MAX_ATTACHMENTS_PER_TRANSACTION).toBe(5);
	});

	test("rechaza nombres vacíos, con separadores o demasiado largos", async () => {
		const invalidNames = [
			"   ",
			"../soporte.pdf",
			`${"a".repeat(252)}.pdf`,
			"carpeta/soporte.pdf",
		];

		for (const name of invalidNames) {
			const file = fileFrom(name, "application/pdf", PDF_BYTES);
			const error = await validateAttachmentFile(file);

			expect(error?.code).toBe("INVALID_FILENAME");
		}
	});

	test("rechaza contenido cuya firma no coincide con el tipo declarado", async () => {
		const file = fileFrom("foto.png", "image/png", JPEG_BYTES);

		await expect(validateAttachmentFile(file)).resolves.toEqual({
			code: "INVALID_FILE_CONTENT",
			message: ATTACHMENT_MESSAGES.invalidContent,
		});
	});

	test("rechaza ejecutables, archivos comprimidos y marcado activo", async () => {
		const malicious = [
			fileFrom("factura.pdf", "application/pdf", MZ_BYTES),
			fileFrom("factura.png", "image/png", ZIP_BYTES),
			fileFrom("foto.webp", "image/webp", [0x3c, 0x73, 0x76, 0x67]),
			fileFrom("foto.png", "image/png", [0x3c, 0x68, 0x74, 0x6d, 0x6c]),
		];

		for (const file of malicious) {
			await expect(validateAttachmentFile(file)).resolves.toEqual({
				code: "MALICIOUS_FILE_DETECTED",
				message: ATTACHMENT_MESSAGES.malicious,
			});
		}
	});

	test("expone la lista de tipos permitidos y el atributo accept", () => {
		expect(ALLOWED_ATTACHMENT_CONTENT_TYPES).toEqual([
			"image/jpeg",
			"image/png",
			"image/webp",
			"application/pdf",
		]);
		expect(ATTACHMENT_ACCEPT_ATTRIBUTE).toContain("application/pdf");
		expect(ATTACHMENT_ACCEPT_ATTRIBUTE).toContain(".webp");
	});

	test("formatea tamaños legibles en B, KB y MB", () => {
		expect(formatAttachmentSize(512)).toBe("512 B");
		expect(formatAttachmentSize(1536)).toBe("1,5 KB");
		expect(formatAttachmentSize(2_621_440)).toBe("2,5 MB");
	});
});
