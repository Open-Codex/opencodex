"use client";

import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function ProfileError({
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	return (
		<div style={{ padding: "80px 24px", textAlign: "center" }}>
			<div className="card" style={{ maxWidth: 520, margin: "0 auto", padding: 40 }}>
				<AlertCircle
					size={44}
					style={{
						color: "var(--status-unavailable)",
						margin: "0 auto 16px",
						display: "block",
					}}
				/>
				<h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>
					Unable to load this profile
				</h1>
				<p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 24 }}>
					Something went wrong while loading the developer profile. Please try
					again.
				</p>
				<div
					style={{
						display: "flex",
						gap: 12,
						justifyContent: "center",
						flexWrap: "wrap",
					}}
				>
					<button
						type="button"
						onClick={reset}
						className="btn btn-primary btn-sm"
					>
						<RefreshCw size={14} /> Try again
					</button>
					<Link href="/explore" className="btn btn-ghost btn-sm">
						Back to Explore
					</Link>
				</div>
			</div>
		</div>
	);
}
