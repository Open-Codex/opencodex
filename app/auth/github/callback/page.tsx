"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Code2, Loader2 } from "lucide-react";
import { AuthService } from "@/lib/api/auth.service";
import { useAuth } from "@/components/providers/AuthContext";
import {
	githubCallbackErrorMessage,
	parseGithubCallbackParams,
} from "@/lib/github-oauth";

export default function GithubCallbackPage() {
	const router = useRouter();
	const { login } = useAuth();
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let active = true;
		const { code, error: callbackError } = parseGithubCallbackParams(
			window.location.hash,
			window.location.search,
		);

		if (callbackError || !code) {
			// Reading window.location requires a client-only effect; SSR has no
			// hash or query string to parse.
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setError(githubCallbackErrorMessage(callbackError));
			return;
		}

		const exchange = async () => {
			try {
				const response = await AuthService.exchangeGithubCode(code);
				if (!active) return;
				login(response.access_token);
				router.replace("/dashboard");
			} catch {
				if (active) setError(githubCallbackErrorMessage(null));
			}
		};

		void exchange();

		return () => {
			active = false;
		};
	}, [login, router]);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				minHeight: "calc(100vh - 130px)",
				alignItems: "center",
				justifyContent: "center",
				padding: "40px 24px",
			}}
		>
			<div
				className="card"
				style={{
					width: "100%",
					maxWidth: 440,
					padding: "40px 32px",
					textAlign: "center",
				}}
			>
				<div
					style={{
						display: "flex",
						justifyContent: "center",
						marginBottom: 24,
					}}
				>
					<div
						style={{
							width: 48,
							height: 48,
							borderRadius: "var(--radius-md)",
							background: "var(--gradient-brand)",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
						}}
					>
						<Code2 size={24} color="white" />
					</div>
				</div>

				{error ? (
					<>
						<h1
							style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: 8 }}
						>
							GitHub sign-in failed
						</h1>
						<div
							role="alert"
							style={{
								display: "flex",
								alignItems: "center",
								gap: 8,
								padding: "10px 14px",
								borderRadius: "var(--radius-md)",
								background: "rgba(239,68,68,0.1)",
								border: "1px solid rgba(239,68,68,0.3)",
								color: "#ef4444",
								fontSize: 13,
								margin: "16px 0 24px",
								textAlign: "left",
							}}
						>
							<AlertCircle size={15} style={{ flexShrink: 0 }} /> {error}
						</div>
						<Link
							href="/login"
							className="btn btn-primary"
							style={{
								width: "100%",
								padding: "12px 16px",
								justifyContent: "center",
								textDecoration: "none",
							}}
						>
							Back to sign in
						</Link>
					</>
				) : (
					<>
						<h1
							style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: 8 }}
						>
							Completing GitHub sign-in
						</h1>
						<p
							aria-live="polite"
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								gap: 8,
								fontSize: 14,
								color: "var(--text-muted)",
								marginTop: 16,
							}}
						>
							<Loader2 size={16} className="animate-spin" /> Please wait…
						</p>
					</>
				)}
			</div>
		</div>
	);
}
