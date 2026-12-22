import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
	title: "GitHub sign-in",
	robots: { index: false, follow: false },
};

export default function GithubCallbackLayout({
	children,
}: {
	children: ReactNode;
}) {
	return <>{children}</>;
}
