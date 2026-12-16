import { ImageResponse } from "next/og";

export const alt = "OpenCodex — Professional Developer Hub";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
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

			<div style={{ display: "flex", flexDirection: "column" }}>
				<div
					style={{
						fontSize: 72,
						fontWeight: 900,
						lineHeight: 1.05,
						letterSpacing: "-2px",
						maxWidth: 960,
						marginBottom: 20,
					}}
				>
					{"Discover the world's best developer talent"}
				</div>
				<div style={{ fontSize: 28, color: "#c7d2fe" }}>
					Profiles, skills and open-source projects from engineers worldwide.
				</div>
			</div>

			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					fontSize: 22,
					color: "#94a3b8",
				}}
			>
				<span>opencodex.app</span>
				<span>Professional Developer Hub</span>
			</div>
		</div>,
		{ ...size },
	);
}
