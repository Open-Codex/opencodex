import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthProvider } from "@/components/providers/AuthContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const inter = Inter({
	subsets: ["latin"],
	variable: "--font-inter",
	display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
	subsets: ["latin"],
	variable: "--font-mono",
	display: "swap",
});

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: {
		default: "OpenCodex — Professional Developer Hub",
		template: `%s | ${SITE_NAME}`,
	},
	description:
		"Discover top developer talent. Browse professional profiles, skills, and open-source projects from engineers worldwide.",
	keywords: [
		"developers",
		"talent",
		"hire",
		"open source",
		"portfolio",
		"engineers",
	],
	authors: [{ name: SITE_NAME }],
	openGraph: {
		type: "website",
		siteName: SITE_NAME,
		title: "OpenCodex — Professional Developer Hub",
		description: "Discover top developer talent worldwide.",
	},
	twitter: {
		card: "summary_large_image",
		title: "OpenCodex",
		description: "Discover top developer talent worldwide.",
	},
};

import Script from "next/script";

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className={`${inter.variable} ${jetbrainsMono.variable}`}>
				<ThemeProvider>
					<AuthProvider>
						<div className="flex flex-col min-h-screen">
							<Navbar />
							<main className="flex-1">{children}</main>
							<Footer />
						</div>
					</AuthProvider>
				</ThemeProvider>

				<Script
					src="https://www.googletagmanager.com/gtag/js?id=G-X33ZHKR5M8"
					strategy="afterInteractive"
				/>
				<Script id="google-analytics" strategy="afterInteractive">
					{`
						window.dataLayer = window.dataLayer || [];
						function gtag(){dataLayer.push(arguments);}
						gtag('js', new Date());

						gtag('config', 'G-X33ZHKR5M8');
					`}
				</Script>
			</body>
		</html>
	);
}
