"use client";

import { useRef, useState, type Ref } from "react";
import { Download } from "lucide-react";
import { AvatarDisplay } from "@/components/ui/AvatarDisplay";
import { SkillBadge } from "@/components/ui/SkillBadge";
import { SITE_URL } from "@/lib/site";
import type { Developer, Skill } from "@/lib/types";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export const MAX_CARD_NAME_LENGTH = 48;
export const MAX_CARD_HEADLINE_LENGTH = 64;
export const MAX_CARD_SKILLS = 10;

const SKILL_CATEGORIES: Skill["category"][] = [
	"language",
	"framework",
	"tool",
	"database",
	"cloud",
];

const CARD_BACKGROUND = "#07070f";
const ERROR_MESSAGE = "Could not generate the card. Please try again.";

export function truncateCardText(value: string, maxLength: number): string {
	const trimmed = (value ?? "").trim();
	const characters = Array.from(trimmed);
	if (characters.length <= maxLength) return trimmed;
	return `${characters.slice(0, maxLength - 1).join("").trimEnd()}…`;
}

export function buildCardFilename(username: string | undefined): string {
	const safe = (username ?? "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `opencodex-${safe || "developer"}-card.png`;
}

function cardName(developer: DeveloperCardData): string {
	const name = (developer.name ?? "").trim();
	if (name) return name;
	const username = (developer.username ?? "").trim();
	return username ? `@${username}` : "Developer";
}

function cardHeadline(developer: DeveloperCardData): string {
	return [developer.seniority, developer.role]
		.map((part) => (typeof part === "string" ? part.trim() : ""))
		.filter(Boolean)
		.join(" ");
}

function cardSkills(developer: DeveloperCardData): Skill[] {
	return (developer.skills ?? [])
		.filter(
			(skill) => typeof skill?.name === "string" && skill.name.trim().length > 0,
		)
		.map((skill) => ({
			name: skill.name.trim(),
			category: SKILL_CATEGORIES.includes(skill.category)
				? skill.category
				: "tool",
		}));
}

export type DeveloperCardData = Pick<
	Developer,
	| "name"
	| "username"
	| "seniority"
	| "role"
	| "avatarStyle"
	| "avatarSeed"
	| "skills"
>;

interface DeveloperCardArtworkProps {
	developer: DeveloperCardData;
	cardRef?: Ref<HTMLDivElement>;
}

export function DeveloperCardArtwork({
	developer,
	cardRef,
}: DeveloperCardArtworkProps) {
	const name = truncateCardText(cardName(developer), MAX_CARD_NAME_LENGTH);
	const headline = truncateCardText(
		cardHeadline(developer),
		MAX_CARD_HEADLINE_LENGTH,
	);
	const skills = cardSkills(developer);
	const visibleSkills = skills.slice(0, MAX_CARD_SKILLS);
	const hiddenSkills = skills.length - visibleSkills.length;
	const username = (developer.username ?? "").trim();
	const profileUrl = username ? `${SITE_URL}/p/${username}` : SITE_URL;
	const displayUrl = profileUrl.replace(/^https?:\/\//, "");
	const avatarSeed =
		(developer.avatarSeed ?? "").trim() || username || "opencodex";

	return (
		<div
			ref={cardRef}
			data-testid="developer-card"
			style={{
				width: CARD_WIDTH,
				height: CARD_HEIGHT,
				boxSizing: "border-box",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				padding: "56px 72px",
				background:
					"linear-gradient(135deg, #07070f 0%, #101028 55%, #1e1b4b 100%)",
				color: "#ffffff",
				fontFamily:
					"var(--font-inter), -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 16 }}>
					<div
						style={{
							width: 44,
							height: 44,
							borderRadius: 12,
							background: "#6366f1",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							fontSize: 18,
							fontWeight: 800,
						}}
					>
						{"</>"}
					</div>
					<span style={{ fontSize: 28, fontWeight: 700 }}>OpenCodex</span>
				</div>
				<span
					style={{
						fontSize: 18,
						fontWeight: 600,
						letterSpacing: "0.1em",
						textTransform: "uppercase",
						color: "#a5b4fc",
					}}
				>
					Developer Card
				</span>
			</div>

			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 44,
					minWidth: 0,
				}}
			>
				<AvatarDisplay
					style={developer.avatarStyle === "abstract" ? "abstract" : "geometric"}
					seed={avatarSeed}
					size={140}
				/>
				<div style={{ minWidth: 0, flex: 1 }}>
					<h2
						style={{
							fontSize: 60,
							fontWeight: 800,
							lineHeight: 1.05,
							letterSpacing: "-1.5px",
							overflowWrap: "anywhere",
						}}
					>
						{name}
					</h2>
					{headline && (
						<p
							style={{
								fontSize: 30,
								fontWeight: 600,
								color: "#c7d2fe",
								marginTop: 12,
							}}
						>
							{headline}
						</p>
					)}
					{visibleSkills.length > 0 && (
						<div style={{ marginTop: 24 }}>
							<p
								style={{
									fontSize: 15,
									fontWeight: 700,
									color: "#94a3b8",
									textTransform: "uppercase",
									letterSpacing: "0.12em",
									marginBottom: 10,
								}}
							>
								Skills
							</p>
							<div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
								{visibleSkills.map((skill, index) => (
									<SkillBadge
										key={`${skill.name}-${index}`}
										skill={skill}
										size="lg"
									/>
								))}
								{hiddenSkills > 0 && (
									<span
										className="badge"
										style={{
											fontSize: 18,
											padding: "6px 14px",
											background: "rgba(148, 163, 184, 0.16)",
											color: "#cbd5f5",
											border: "1px solid rgba(148, 163, 184, 0.24)",
										}}
									>
										+{hiddenSkills} more
									</span>
								)}
							</div>
						</div>
					)}
				</div>
			</div>

			<div style={{ fontSize: 22, fontWeight: 500, color: "#94a3b8" }}>
				{displayUrl}
			</div>
		</div>
	);
}

interface ExportDeveloperCardProps {
	developer: DeveloperCardData;
}

export function ExportDeveloperCard({ developer }: ExportDeveloperCardProps) {
	const cardRef = useRef<HTMLDivElement>(null);
	const [exporting, setExporting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleExport() {
		if (!cardRef.current || exporting) return;
		setExporting(true);
		setError(null);
		try {
			const { default: html2canvas } = await import("html2canvas-pro");
			const canvas = await html2canvas(cardRef.current, {
				scale: 2,
				backgroundColor: CARD_BACKGROUND,
				logging: false,
			});
			const blob = await new Promise<Blob | null>((resolve) => {
				canvas.toBlob(resolve, "image/png");
			});
			if (!blob) throw new Error("Canvas export returned no image data");
			const objectUrl = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = objectUrl;
			link.download = buildCardFilename(developer.username);
			try {
				document.body.appendChild(link);
				link.click();
			} finally {
				link.remove();
				// Defer revocation so the browser can start the download from the blob URL.
				setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
			}
		} catch (err) {
			console.error("Failed to export developer card", err);
			setError(ERROR_MESSAGE);
		} finally {
			setExporting(false);
		}
	}

	return (
		<div>
			<button
				type="button"
				className="btn btn-ghost btn-sm"
				onClick={handleExport}
				disabled={exporting}
				aria-busy={exporting}
				style={{ width: "100%", gap: 8 }}
			>
				<Download size={15} aria-hidden="true" />
				{exporting ? "Generating card…" : "Download Developer Card"}
			</button>
			{error && (
				<p
					role="alert"
					style={{
						marginTop: 8,
						fontSize: 12,
						color: "var(--status-unavailable)",
					}}
				>
					{error}
				</p>
			)}
			<div
				aria-hidden="true"
				style={{
					position: "fixed",
					left: -10000,
					top: 0,
					pointerEvents: "none",
				}}
			>
				<DeveloperCardArtwork developer={developer} cardRef={cardRef} />
			</div>
		</div>
	);
}
