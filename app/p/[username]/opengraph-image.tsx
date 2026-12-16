import { ImageResponse } from "next/og";
import { getDeveloperByUsername } from "@/lib/mock-actions";

export const alt = "OpenCodex developer profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

interface ProfileImageProps {
	params: Promise<{ username: string }>;
}

export default async function Image({ params }: ProfileImageProps) {
	const { username } = await params;

	let dev = null;
	try {
		dev = await getDeveloperByUsername(username);
	} catch {
		// Fall back to a generic card when the API is unavailable.
	}

	const name = dev?.name ?? username;
	const role = dev ? `${dev.seniority} ${dev.role}` : "Developer Profile";
	const featured = dev?.featured ?? false;
	const badgeLabel = featured ? "Featured Developer" : "Developer Profile";
	const badgeColor = featured ? "#fbbf24" : "#a5b4fc";

	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				padding: "64px 72px",
				background:
					"linear-gradient(135deg, #07070f 0%, #101028 55%, #1e1b4b 100%)",
				color: "white",
				fontFamily: "sans-serif",
			}}
		>
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
				}}
			>
				<div style={{ display: "flex", alignItems: "center" }}>
					<div
						style={{
							width: 44,
							height: 44,
							borderRadius: 12,
							background: "#6366f1",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							fontSize: 20,
							fontWeight: 800,
							marginRight: 16,
						}}
					>
						{"</>"}
					</div>
					<div style={{ fontSize: 28, fontWeight: 700 }}>OpenCodex</div>
				</div>
				<div
					style={{
						fontSize: 22,
						fontWeight: 700,
						color: badgeColor,
						border: `2px solid ${badgeColor}`,
						borderRadius: 999,
						padding: "8px 20px",
					}}
				>
					{badgeLabel}
				</div>
			</div>

			<div
				style={{
					display: "flex",
					flexDirection: "column",
					maxWidth: 1000,
				}}
			>
				<div
					style={{
						fontSize: 76,
						fontWeight: 900,
						lineHeight: 1.05,
						letterSpacing: "-2px",
						marginBottom: 16,
					}}
				>
					{name}
				</div>
				<div style={{ fontSize: 34, color: "#c7d2fe", fontWeight: 600 }}>
					{role}
				</div>
				<div style={{ fontSize: 24, color: "#94a3b8", marginTop: 12 }}>
					{`@${username}`}
				</div>
			</div>

			<div style={{ display: "flex", fontSize: 22, color: "#94a3b8" }}>
				<span>{`opencodex.app/p/${username}`}</span>
			</div>
		</div>,
		{ ...size },
	);
}
