import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { ThemeProvider, themeInitScript } from "@/src/lib/theme";

import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({
	variable: "--font-inter",
	subsets: ["latin"],
	display: "swap",
});

export const metadata: Metadata = {
	title: {
		default: "FinanceOS · Finanzas personales",
		template: "%s · FinanceOS",
	},
	description:
		"Cuentas, movimientos, presupuestos, deudas y metas de ahorro en pesos colombianos, en un solo lugar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html
			lang="es"
			suppressHydrationWarning
			className={`${inter.variable} h-full antialiased`}
		>
			<head>
				{/* Script en línea y bloqueante: se ejecuta durante el parseo del
				    <head>, antes del primer pintado. Con `next/script`
				    `beforeInteractive` el script se encola en `self.__next_s` y la
				    clase `dark` llegaba ~95 ms después del FCP, así que el tema
				    oscuro destellaba en claro. El texto se importa de
				    src/lib/theme/theme-script.ts: sigue habiendo una sola fuente. */}
				<script
					id="financeos-theme"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: el contenido es la constante estática themeInitScript, no entrada de usuario.
					dangerouslySetInnerHTML={{ __html: themeInitScript }}
				/>
			</head>
			<body className="flex min-h-full flex-col">
				{/* Providers va por fuera del tema: la caché de consultas no depende del
				    tema y así cualquier componente cliente puede usar el mismo cliente,
				    también los que un día vivan fuera de <ThemeProvider>. */}
				<Providers>
					<ThemeProvider>{children}</ThemeProvider>
				</Providers>
			</body>
		</html>
	);
}
