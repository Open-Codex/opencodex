"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { AvatarDisplay } from "@/components/ui/AvatarDisplay";
import { SkillBadge } from "@/components/ui/SkillBadge";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { AvatarStyle, Availability, Skill } from "@/lib/types";
import {
	Save,
	Plus,
	Trash2,
	Eye,
	Edit3,
	CheckCircle,
	LogOut,
	AlertCircle,
	Github,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { DeveloperService } from "@/lib/api/developer.service";
import { AuthService } from "@/lib/api/auth.service";
import { ProjectService } from "@/lib/api/project.service";
import { SkillService } from "@/lib/api/skill.service";
import { ApiError, fetchApi } from "@/lib/api/client";
import { availabilityFromApi, statusToApi, type ApiSkill } from "@/lib/api/types";
import { githubLinkFeedback, navigateToExternalUrl } from "@/lib/github-oauth";

const SENIORITIES = ["Junior", "Mid", "Senior", "Staff", "Lead", "Principal"];
const ROLES = [
	"Frontend Engineer",
	"Backend Engineer",
	"Full Stack Engineer",
	"Mobile Engineer",
	"DevOps Engineer",
	"Data Engineer",
	"Machine Learning Engineer",
	"Platform Engineer",
	"Security Engineer",
];
const AVAILABILITIES: Array<{ value: Availability; label: string }> = [
	{ value: "available", label: "Available" },
	{ value: "busy", label: "Busy" },
	{ value: "unavailable", label: "Unavailable" },
];

interface ProjectForm {
	id: string;
	title: string;
	description: string;
	repoUrl: string;
	productionUrl: string;
	isNew?: boolean;
}

function formatProjectError(error: unknown, fallback: string): string {
	if (error instanceof ApiError) {
		const rawMessages = error.body?.message;
		if (Array.isArray(rawMessages)) {
			const messages = rawMessages.filter(
				(message): message is string => typeof message === "string",
			);
			if (messages.length > 0) {
				return messages
					.map((message) =>
						message
							.replace(/\brepoUrl\b/g, "Repository URL")
							.replace(/\bproductionUrl\b/g, "Production URL")
							.replace(/must be a URL address/g, "must be a valid URL"),
					)
					.join("; ");
			}
		}
	}
	return error instanceof Error ? error.message : fallback;
}

export default function DashboardPage() {
	const { user, isLoading: authLoading, logout } = useAuth();
	const router = useRouter();

	const [form, setForm] = useState({
		name: "",
		username: "",
		seniority: "Junior",
		role: "Full Stack Engineer",
		status: "available" as Availability,
		bio: "",
		readme: "",
		avatarStyle: "geometric" as AvatarStyle,
		avatarSeed: "",
		location: "",
		experienceYears: 0,
		remoteOk: false,
		githubUrl: "",
		linkedinUrl: "",
		twitterUrl: "",
		portfolioUrl: "",
	});
	const [skills, setSkills] = useState<Skill[]>([]);
	const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
	const [projects, setProjects] = useState<ProjectForm[]>([]);
	const [creatingProjectId, setCreatingProjectId] = useState<string | null>(
		null,
	);
	const [draftError, setDraftError] = useState<{
		id: string;
		message: string;
	} | null>(null);
	const draftSequence = useRef(0);
	const [newSkill, setNewSkill] = useState("");
	const [isSkillDropdownOpen, setIsSkillDropdownOpen] = useState(false);
	const [readmeMode, setReadmeMode] = useState<"edit" | "preview">("edit");
	const [saving, setSaving] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState("");
	const [loadingProfile, setLoadingProfile] = useState(true);
	const [githubLinked, setGithubLinked] = useState(false);
	const [githubUsername, setGithubUsername] = useState<string | null>(null);
	const [githubLoading, setGithubLoading] = useState(false);
	const [githubFeedback, setGithubFeedback] = useState<{
		type: "success" | "error";
		message: string;
	} | null>(null);
	const [confirmUnlinkGithub, setConfirmUnlinkGithub] = useState(false);

	// Redirect if unauthenticated
	useEffect(() => {
		if (!authLoading && !user) router.push("/login");
	}, [authLoading, user, router]);

	// Load profile data
	const loadProfile = useCallback(async () => {
		if (!user) return;
		setLoadingProfile(true);
		try {
			const myDev = await DeveloperService.getMe();

			setGithubLinked(Boolean(myDev.githubLinked));
			setGithubUsername(myDev.githubUsername ?? null);

			setForm({
				name: myDev.name ?? "",
				username: myDev.username ?? "",
				seniority:
					{
						JUNIOR: "Junior",
						MID: "Mid",
						SENIOR: "Senior",
						STAFF: "Staff",
						LEAD: "Lead",
						PRINCIPAL: "Principal",
					}[myDev.seniority as string] ?? "Junior",
				role: myDev.role ?? "",
				status: availabilityFromApi(myDev.status),
				bio: myDev.bio ?? "",
				readme: myDev.readme ?? "",
				avatarStyle: (myDev.avatarStyle?.toLowerCase() ??
					"geometric") as AvatarStyle,
				avatarSeed: myDev.avatarSeed ?? myDev.username ?? "",
				location: myDev.location ?? "",
				experienceYears: myDev.experienceYears ?? 0,
				remoteOk: myDev.remoteOk ?? false,
				githubUrl: myDev.githubUrl ?? "",
				linkedinUrl: myDev.linkedinUrl ?? "",
				twitterUrl: myDev.twitterUrl ?? "",
				portfolioUrl: myDev.portfolioUrl ?? "",
			});
			setSkills(
				(myDev.skills ?? []).map(
					(s: { skill: { name: string; category?: string } }) => ({
						name: s.skill.name,
						category: (s.skill.category?.toLowerCase() ??
							"tool") as Skill["category"],
					}),
				),
			);

			// Load projects
			const projectsData = await ProjectService.getMine();
			setProjects(
				projectsData.map((p) => ({
					id: p.id,
					title: p.title,
					description: p.description,
					repoUrl: p.repoUrl ?? "",
					productionUrl: p.productionUrl ?? "",
				})),
			);

			// Load all available skills
			try {
				const allSkillsRaw = await fetchApi<ApiSkill[]>("/skill");
				setAvailableSkills(
					allSkillsRaw.map((s) => ({
						name: s.name,
						category: (s.category?.toLowerCase() ??
							"tool") as Skill["category"],
					})),
				);
			} catch (e) {
				console.error("Failed to load global skills", e);
			}
		} catch (e) {
			console.error("Failed to load profile:", e);
		} finally {
			setLoadingProfile(false);
		}
	}, [user]);

	useEffect(() => {
		// Data loading after auth resolves; loadProfile sets the loading flag
		// synchronously before awaiting, which is intentional.
		// eslint-disable-next-line react-hooks/set-state-in-effect -- fetch in effect; no data layer until the test setup lands
		if (user) loadProfile();
	}, [user, loadProfile]);

	useEffect(() => {
		const feedback = githubLinkFeedback(window.location.search);
		if (!feedback) return;
		// Reads the OAuth redirect query on mount; window is unavailable during SSR.
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setGithubFeedback(feedback);
		window.history.replaceState(null, "", "/dashboard");
	}, []);

	const handleConnectGithub = async () => {
		setGithubFeedback(null);
		setGithubLoading(true);
		try {
			const { authorizeUrl } = await AuthService.startGithubLink();
			navigateToExternalUrl(authorizeUrl);
		} catch (e) {
			setGithubFeedback({
				type: "error",
				message: e instanceof Error ? e.message : "Failed to connect GitHub",
			});
			setGithubLoading(false);
		}
	};

	const handleUnlinkGithub = async () => {
		setGithubFeedback(null);
		setGithubLoading(true);
		try {
			await AuthService.unlinkGithub();
			setGithubLinked(false);
			setGithubUsername(null);
			setConfirmUnlinkGithub(false);
			setGithubFeedback({
				type: "success",
				message: "GitHub account unlinked.",
			});
		} catch (e) {
			setGithubFeedback({
				type: "error",
				message: e instanceof Error ? e.message : "Failed to unlink GitHub",
			});
		} finally {
			setGithubLoading(false);
		}
	};

	const handleSave = async () => {
		setError("");
		setSaving(true);
		try {
			const seniorityMap: Record<string, string> = {
				Junior: "JUNIOR",
				Mid: "MID",
				Senior: "SENIOR",
				Staff: "STAFF",
				Lead: "LEAD",
				Principal: "PRINCIPAL",
			};
			await DeveloperService.updateProfile({
				name: form.name,
				seniority: seniorityMap[form.seniority] ?? form.seniority,
				role: form.role,
				bio: form.bio,
				readme: form.readme,
				location: form.location,
				experienceYears: Number(form.experienceYears),
				avatarStyle: form.avatarStyle.toUpperCase(),
				avatarSeed: form.avatarSeed,
				status: statusToApi(form.status),
				remoteOk: form.remoteOk,
				githubUrl: form.githubUrl || null,
				linkedinUrl: form.linkedinUrl || null,
				twitterUrl: form.twitterUrl || null,
				portfolioUrl: form.portfolioUrl || null,
			});

			// Save skills (an empty list clears all skills)
			await SkillService.assignToMe(skills.map((s) => s.name));

			setSaved(true);
			setTimeout(() => setSaved(false), 2500);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to save");
		} finally {
			setSaving(false);
		}
	};

	const addSkill = (skillToAdd: Skill) => {
		if (
			skills.some((s) => s.name.toLowerCase() === skillToAdd.name.toLowerCase())
		) {
			setNewSkill("");
			setIsSkillDropdownOpen(false);
			return;
		}
		setSkills((s) => [...s, skillToAdd]);
		setNewSkill("");
		setIsSkillDropdownOpen(false);
	};

	const removeSkill = (name: string) =>
		setSkills((s) => s.filter((sk) => sk.name !== name));

	const addProject = () => {
		draftSequence.current += 1;
		setProjects((p) => [
			...p,
			{
				id: `draft-${draftSequence.current}`,
				title: "",
				description: "",
				repoUrl: "",
				productionUrl: "",
				isNew: true,
			},
		]);
	};

	const createProject = async (id: string) => {
		const proj = projects.find((p) => p.id === id);
		if (!proj || !proj.isNew) return;
		if (!proj.title.trim()) {
			setDraftError({ id, message: "Project title is required" });
			return;
		}
		setDraftError(null);
		setCreatingProjectId(id);
		try {
			const created = await ProjectService.create({
				title: proj.title,
				description: proj.description,
				repoUrl: proj.repoUrl || undefined,
				productionUrl: proj.productionUrl || undefined,
			});
			setProjects((p) =>
				p.map((pr) =>
					pr.id === id
						? {
								id: created.id,
								title: created.title,
								description: created.description,
								repoUrl: created.repoUrl ?? "",
								productionUrl: created.productionUrl ?? "",
							}
						: pr,
				),
			);
			setDraftError(null);
		} catch (e) {
			setDraftError({
				id,
				message: formatProjectError(e, "Failed to create project"),
			});
		} finally {
			setCreatingProjectId(null);
		}
	};

	const removeProject = async (id: string) => {
		const proj = projects.find((p) => p.id === id);
		if (proj?.isNew) {
			setDraftError((current) => (current?.id === id ? null : current));
			setProjects((p) => p.filter((pr) => pr.id !== id));
			return;
		}
		try {
			await ProjectService.remove(id);
			setProjects((p) => p.filter((pr) => pr.id !== id));
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to delete project");
		}
	};

	const saveProject = async (id: string) => {
		const proj = projects.find((p) => p.id === id);
		if (!proj || proj.isNew) return;
		try {
			await ProjectService.update(id, {
				title: proj.title,
				description: proj.description,
				repoUrl: proj.repoUrl || undefined,
				productionUrl: proj.productionUrl || undefined,
			});
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to update project");
		}
	};

	const updateProject = (id: string, field: string, value: string) => {
		setDraftError((current) => (current?.id === id ? null : current));
		setProjects((p) =>
			p.map((pr) => (pr.id === id ? { ...pr, [field]: value } : pr)),
		);
	};

	const fieldStyle: React.CSSProperties = {
		display: "flex",
		flexDirection: "column",
		gap: 6,
		marginBottom: 20,
	};
	const labelStyle: React.CSSProperties = {
		fontSize: 12,
		fontWeight: 700,
		color: "var(--text-muted)",
		textTransform: "uppercase",
		letterSpacing: "0.07em",
	};

	if (authLoading || loadingProfile) {
		return (
			<div
				style={{
					display: "flex",
					justifyContent: "center",
					alignItems: "center",
					minHeight: "50vh",
				}}
			>
				<div className="skeleton" style={{ width: 200, height: 24 }} />
			</div>
		);
	}

	if (!user) return null;

	return (
		<div style={{ padding: "40px 24px 80px" }}>
			<div className="container-section" style={{ maxWidth: 880 }}>
				{/* Header */}
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
						marginBottom: 32,
						flexWrap: "wrap",
						gap: 12,
					}}
				>
					<div>
						<h1
							style={{
								fontSize: "1.75rem",
								fontWeight: 800,
								letterSpacing: "-0.5px",
							}}
						>
							Your Profile
						</h1>
						<p
							style={{ fontSize: 14, color: "var(--text-muted)", marginTop: 4 }}
						>
							@{form.username}
						</p>
					</div>
					<div style={{ display: "flex", gap: 8 }}>
						<button
							onClick={() => {
								logout();
								router.push("/");
							}}
							className="btn btn-ghost btn-sm"
						>
							<LogOut size={14} /> Logout
						</button>
						<button
							onClick={handleSave}
							disabled={saving}
							className="btn btn-primary"
							style={{ display: "flex", alignItems: "center", gap: 8 }}
						>
							{saved ? <CheckCircle size={16} /> : <Save size={16} />}
							{saved ? "Saved!" : saving ? "Saving…" : "Save Changes"}
						</button>
					</div>
				</div>

				{/* Error bar */}
				{error && (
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
							marginBottom: 20,
						}}
					>
						<AlertCircle size={15} /> {error}
					</div>
				)}

				<div
					style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 28 }}
				>
					{/* Avatar preview */}
					<div>
						<div className="card" style={{ padding: 20, textAlign: "center" }}>
							<AvatarDisplay
								style={form.avatarStyle}
								seed={form.avatarSeed}
								size={100}
							/>
							<p
								style={{
									fontSize: 12,
									color: "var(--text-muted)",
									margin: "12px 0 16px",
								}}
							>
								Avatar Style
							</p>
							<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
								{(["geometric", "abstract"] as AvatarStyle[]).map((style) => (
									<button
										key={style}
										type="button"
										aria-pressed={form.avatarStyle === style}
										onClick={() =>
											setForm((f) => ({ ...f, avatarStyle: style }))
										}
										style={{
											padding: "8px",
											borderRadius: "var(--radius-md)",
											border: `1px solid ${form.avatarStyle === style ? "var(--brand-primary)" : "var(--border-base)"}`,
											background:
												form.avatarStyle === style
													? "var(--brand-glow)"
													: "transparent",
											color:
												form.avatarStyle === style
													? "var(--brand-primary)"
													: "var(--text-secondary)",
											cursor: "pointer",
											fontSize: 13,
											fontWeight: 500,
											textTransform: "capitalize",
											transition: "all var(--transition-fast)",
										}}
									>
										{style}
									</button>
								))}
							</div>
							<div
								style={{
									...fieldStyle,
									marginTop: 16,
									textAlign: "left",
								}}
							>
								<label htmlFor="avatar-seed" style={labelStyle}>
									Avatar Seed
								</label>
								<input
									id="avatar-seed"
									className="input"
									maxLength={64}
									value={form.avatarSeed}
									onChange={(e) =>
										setForm((f) => ({ ...f, avatarSeed: e.target.value }))
									}
								/>
							</div>
							<a
								href="https://cv.opencodex.app/"
								target="_blank"
								rel="noopener noreferrer"
								className="btn btn-primary"
								style={{ display: "flex", alignItems: "center", gap: 8 }}
							>
								CV Builder
							</a>
						</div>
					</div>

					{/* Form */}
					<div>
						{/* Basic info */}
						<div className="card" style={{ padding: 24, marginBottom: 20 }}>
							<h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>
								Basic Info
							</h2>
							<div style={fieldStyle}>
								<label htmlFor="dashboard-name" style={labelStyle}>
									Display Name
								</label>
								<input
									id="dashboard-name"
									className="input"
									value={form.name}
									onChange={(e) =>
										setForm((f) => ({ ...f, name: e.target.value }))
									}
								/>
							</div>
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "1fr 1fr 1fr",
									gap: 16,
								}}
							>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-seniority" style={labelStyle}>
										Seniority
									</label>
									<select
										id="dashboard-seniority"
										className="input"
										value={form.seniority}
										onChange={(e) =>
											setForm((f) => ({ ...f, seniority: e.target.value }))
										}
									>
										{SENIORITIES.map((s) => (
											<option key={s}>{s}</option>
										))}
									</select>
								</div>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-role" style={labelStyle}>
										Role
									</label>
									<select
										id="dashboard-role"
										className="input"
										value={form.role}
										onChange={(e) =>
											setForm((f) => ({ ...f, role: e.target.value }))
										}
									>
										{ROLES.map((r) => (
											<option key={r}>{r}</option>
										))}
									</select>
								</div>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-availability" style={labelStyle}>
										Availability
									</label>
									<select
										id="dashboard-availability"
										className="input"
										value={form.status}
										onChange={(e) =>
											setForm((f) => ({
												...f,
												status: e.target.value as Availability,
											}))
										}
									>
										{AVAILABILITIES.map((option) => (
											<option key={option.value} value={option.value}>
												{option.label}
											</option>
										))}
									</select>
								</div>
							</div>
							<div style={fieldStyle}>
								<label htmlFor="dashboard-bio" style={labelStyle}>
									Short Bio
								</label>
								<textarea
									id="dashboard-bio"
									className="input"
									rows={3}
									value={form.bio}
									onChange={(e) =>
										setForm((f) => ({ ...f, bio: e.target.value }))
									}
									style={{ resize: "vertical", fontFamily: "inherit" }}
								/>
							</div>
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "1fr 1fr 1fr",
									gap: 16,
								}}
							>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-location" style={labelStyle}>
										Location
									</label>
									<input
										id="dashboard-location"
										className="input"
										placeholder="e.g. London, UK"
										value={form.location}
										onChange={(e) =>
											setForm((f) => ({ ...f, location: e.target.value }))
										}
									/>
								</div>
								<div style={fieldStyle}>
									<label
										htmlFor="dashboard-experience-years"
										style={labelStyle}
									>
										Years of Experience
									</label>
									<input
										id="dashboard-experience-years"
										type="number"
										min="0"
										className="input"
										value={form.experienceYears}
										onChange={(e) =>
											setForm((f) => ({
												...f,
												experienceYears: parseInt(e.target.value) || 0,
											}))
										}
									/>
								</div>
								<div style={fieldStyle}>
									<span aria-hidden="true" style={labelStyle} />
									<label
										style={{
											display: "flex",
											alignItems: "center",
											gap: 8,
											marginTop: 12,
											cursor: "pointer",
											fontSize: 14,
										}}
									>
										<input
											type="checkbox"
											checked={form.remoteOk}
											onChange={(e) =>
												setForm((f) => ({ ...f, remoteOk: e.target.checked }))
											}
											style={{
												width: 18,
												height: 18,
												accentColor: "var(--brand-primary)",
											}}
										/>
										Open to Remote Work
									</label>
								</div>
							</div>
						</div>

						{/* Links */}
						<div className="card" style={{ padding: 24, marginBottom: 20 }}>
							<h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>
								Social & Links
							</h2>
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "1fr 1fr",
									gap: 16,
								}}
							>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-github-url" style={labelStyle}>
										GitHub URL
									</label>
									<input
										id="dashboard-github-url"
										className="input"
										placeholder="https://github.com/..."
										value={form.githubUrl}
										onChange={(e) =>
											setForm((f) => ({ ...f, githubUrl: e.target.value }))
										}
									/>
								</div>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-linkedin-url" style={labelStyle}>
										LinkedIn URL
									</label>
									<input
										id="dashboard-linkedin-url"
										className="input"
										placeholder="https://linkedin.com/in/..."
										value={form.linkedinUrl}
										onChange={(e) =>
											setForm((f) => ({ ...f, linkedinUrl: e.target.value }))
										}
									/>
								</div>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-twitter-url" style={labelStyle}>
										Twitter / X URL
									</label>
									<input
										id="dashboard-twitter-url"
										className="input"
										placeholder="https://twitter.com/..."
										value={form.twitterUrl}
										onChange={(e) =>
											setForm((f) => ({ ...f, twitterUrl: e.target.value }))
										}
									/>
								</div>
								<div style={fieldStyle}>
									<label htmlFor="dashboard-portfolio-url" style={labelStyle}>
										Personal Portfolio
									</label>
									<input
										id="dashboard-portfolio-url"
										className="input"
										placeholder="https://..."
										value={form.portfolioUrl}
										onChange={(e) =>
											setForm((f) => ({ ...f, portfolioUrl: e.target.value }))
										}
									/>
								</div>
							</div>
						</div>

						{/* Connected accounts */}
						<div className="card" style={{ padding: 24, marginBottom: 20 }}>
							<h2
								style={{
									fontSize: 15,
									fontWeight: 700,
									marginBottom: 16,
									display: "flex",
									alignItems: "center",
									gap: 8,
								}}
							>
								<Github size={16} /> Connected accounts
							</h2>
							{githubFeedback && (
								<div
									role={githubFeedback.type === "error" ? "alert" : "status"}
									style={{
										display: "flex",
										alignItems: "center",
										gap: 8,
										padding: "10px 14px",
										borderRadius: "var(--radius-md)",
										background:
											githubFeedback.type === "error"
												? "rgba(239,68,68,0.1)"
												: "rgba(34,197,94,0.1)",
										border:
											githubFeedback.type === "error"
												? "1px solid rgba(239,68,68,0.3)"
												: "1px solid rgba(34,197,94,0.3)",
										color:
											githubFeedback.type === "error"
												? "#ef4444"
												: "#22c55e",
										fontSize: 13,
										marginBottom: 16,
									}}
								>
									{githubFeedback.type === "error" ? (
										<AlertCircle size={15} />
									) : (
										<CheckCircle size={15} />
									)}{" "}
									{githubFeedback.message}
								</div>
							)}
							{githubLinked ? (
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										gap: 12,
										flexWrap: "wrap",
									}}
								>
									<div>
										<div style={{ fontWeight: 600 }}>GitHub</div>
										<div
											style={{
												fontSize: 13,
												color: "var(--text-muted)",
											}}
										>
											{githubUsername
												? `Connected as @${githubUsername}`
												: "Connected"}
										</div>
									</div>
									{confirmUnlinkGithub ? (
										<div
											role="group"
											aria-label="Confirm unlinking GitHub"
											style={{
												display: "flex",
												alignItems: "center",
												gap: 8,
												flexWrap: "wrap",
											}}
										>
											<span
												style={{
													fontSize: 13,
													color: "var(--text-muted)",
												}}
											>
												You will still be able to sign in with your password.
											</span>
											<button
												type="button"
												className="btn btn-sm"
												onClick={() => setConfirmUnlinkGithub(false)}
												disabled={githubLoading}
											>
												Cancel
											</button>
											<button
												type="button"
												className="btn btn-primary btn-sm"
												onClick={handleUnlinkGithub}
												disabled={githubLoading}
											>
												{githubLoading ? "Unlinking…" : "Confirm unlink"}
											</button>
										</div>
									) : (
										<button
											type="button"
											className="btn"
											onClick={() => setConfirmUnlinkGithub(true)}
											disabled={githubLoading}
										>
											Unlink GitHub
										</button>
									)}
								</div>
							) : (
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										gap: 12,
										flexWrap: "wrap",
									}}
								>
									<p
										style={{
											fontSize: 13,
											color: "var(--text-muted)",
											margin: 0,
										}}
									>
										Connect your GitHub account to sign in with GitHub. Your
										email and password login keeps working.
									</p>
									<button
										type="button"
										className="btn btn-primary"
										onClick={handleConnectGithub}
										disabled={githubLoading}
									>
										{githubLoading ? "Connecting…" : "Connect GitHub"}
									</button>
								</div>
							)}
						</div>

						{/* Skills */}
						<div className="card" style={{ padding: 24, marginBottom: 20 }}>
							<h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
								Skills
							</h2>
							<div
								style={{
									display: "flex",
									flexWrap: "wrap",
									gap: 8,
									marginBottom: 16,
								}}
							>
								{skills.map((skill) => (
									<div
										key={skill.name}
										style={{ display: "flex", alignItems: "center", gap: 4 }}
									>
										<SkillBadge skill={skill} />
										<button
											type="button"
											aria-label={`Remove ${skill.name}`}
											onClick={() => removeSkill(skill.name)}
											style={{
												background: "none",
												border: "none",
												cursor: "pointer",
												color: "var(--text-muted)",
												padding: 2,
												display: "flex",
											}}
										>
											<Trash2 size={11} />
										</button>
									</div>
								))}
							</div>
							<div
								style={{ position: "relative" }}
								onBlur={(event) => {
									const nextTarget = event.relatedTarget;
									if (
										!(nextTarget instanceof Node) ||
										!event.currentTarget.contains(nextTarget)
									) {
										setIsSkillDropdownOpen(false);
									}
								}}
							>
								<input
									className="input"
									aria-label="Search and add a skill"
									placeholder="Search and add a skill..."
									value={newSkill}
									onChange={(e) => {
										setNewSkill(e.target.value);
										setIsSkillDropdownOpen(true);
									}}
									onFocus={() => setIsSkillDropdownOpen(true)}
									onKeyDown={(e) => {
										if (e.key === "Escape") setIsSkillDropdownOpen(false);
									}}
									style={{ width: "100%" }}
								/>
								{isSkillDropdownOpen && (
									<div
										style={{
											position: "absolute",
											top: "100%",
											left: 0,
											right: 0,
											marginTop: 4,
											background: "var(--bg-elevated)",
											border: "1px solid var(--border-base)",
											borderRadius: "var(--radius-md)",
											maxHeight: 220,
											overflowY: "auto",
											zIndex: 20,
											boxShadow: "0 10px 25px rgba(0,0,0,0.3)",
										}}
									>
										{(() => {
											const filtered = availableSkills.filter((s) =>
												s.name.toLowerCase().includes(newSkill.toLowerCase()),
											);
											if (filtered.length === 0) {
												return (
													<div
														style={{
															padding: "12px",
															fontSize: 13,
															color: "var(--text-muted)",
															textAlign: "center",
														}}
													>
														No skills found. Admins can add them.
													</div>
												);
											}
											return filtered.map((skill) => (
												<button
													key={skill.name}
													type="button"
													onClick={() => addSkill(skill)}
													onMouseDown={(e) => e.preventDefault()}
													style={{
														display: "block",
														width: "100%",
														textAlign: "left",
														padding: "10px 12px",
														cursor: "pointer",
														background: "transparent",
														border: "none",
														borderBottom: "1px solid var(--border-base)",
														color: "inherit",
														font: "inherit",
													}}
												>
													<SkillBadge skill={skill} size="sm" />
												</button>
											));
										})()}
									</div>
								)}
							</div>
						</div>

						{/* README */}
						<div className="card" style={{ padding: 24, marginBottom: 20 }}>
							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									marginBottom: 16,
								}}
							>
								<h2 style={{ fontSize: 15, fontWeight: 700 }}>README</h2>
								<div style={{ display: "flex", gap: 6 }}>
									<button
										type="button"
										aria-pressed={readmeMode === "edit"}
										onClick={() => setReadmeMode("edit")}
										className={`btn btn-sm ${readmeMode === "edit" ? "btn-primary" : "btn-ghost"}`}
									>
										<Edit3 size={13} /> Edit
									</button>
									<button
										type="button"
										aria-pressed={readmeMode === "preview"}
										onClick={() => setReadmeMode("preview")}
										className={`btn btn-sm ${readmeMode === "preview" ? "btn-primary" : "btn-ghost"}`}
									>
										<Eye size={13} /> Preview
									</button>
								</div>
							</div>
							{readmeMode === "edit" ? (
								<textarea
									className="input font-mono"
									aria-label="README"
									rows={12}
									value={form.readme}
									onChange={(e) =>
										setForm((f) => ({ ...f, readme: e.target.value }))
									}
									style={{ resize: "vertical", fontSize: 13, lineHeight: 1.6 }}
								/>
							) : (
								<div
									style={{
										padding: 16,
										background: "var(--bg-elevated)",
										borderRadius: "var(--radius-md)",
										border: "1px solid var(--border-base)",
										minHeight: 200,
									}}
								>
									<MarkdownRenderer content={form.readme} />
								</div>
							)}
						</div>

						{/* Projects */}
						<div className="card" style={{ padding: 24 }}>
							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									marginBottom: 16,
								}}
							>
								<h2 style={{ fontSize: 15, fontWeight: 700 }}>Projects</h2>
								<button
									type="button"
									onClick={addProject}
									className="btn btn-ghost btn-sm"
								>
									<Plus size={14} /> Add Project
								</button>
							</div>
							<div
								style={{ display: "flex", flexDirection: "column", gap: 16 }}
							>
								{projects.map((project) => (
									<div
										key={project.id}
										style={{
											padding: 16,
											background: "var(--bg-elevated)",
											borderRadius: "var(--radius-md)",
											border: "1px solid var(--border-base)",
										}}
									>
										<div
											style={{
												display: "flex",
												justifyContent: "space-between",
												marginBottom: 12,
											}}
										>
											<input
												className="input"
												aria-label="Project title"
												placeholder="Project title"
												value={project.title}
												onChange={(e) =>
													updateProject(project.id, "title", e.target.value)
												}
												onBlur={() => saveProject(project.id)}
												style={{ fontWeight: 600, fontSize: 14 }}
											/>
											<button
												type="button"
												onClick={() => removeProject(project.id)}
												aria-label={
													project.isNew
														? "Discard draft"
														: "Delete project"
												}
												style={{
													marginLeft: 8,
													background: "none",
													border: "none",
													cursor: "pointer",
													color: "var(--status-unavailable)",
													padding: 6,
													display: "flex",
													flexShrink: 0,
												}}
											>
												<Trash2 size={16} />
											</button>
										</div>
										<textarea
											className="input"
											aria-label="Project description"
											rows={2}
											placeholder="Description…"
											value={project.description}
											onChange={(e) =>
												updateProject(project.id, "description", e.target.value)
											}
											onBlur={() => saveProject(project.id)}
											style={{
												marginBottom: 8,
												resize: "none",
												fontFamily: "inherit",
												fontSize: 13,
											}}
										/>
										<div
											style={{
												display: "grid",
												gridTemplateColumns: "1fr 1fr",
												gap: 8,
											}}
										>
											<input
												className="input"
												aria-label="Project GitHub URL"
												placeholder="GitHub URL"
												value={project.repoUrl}
												onChange={(e) =>
													updateProject(project.id, "repoUrl", e.target.value)
												}
												onBlur={() => saveProject(project.id)}
												style={{ fontSize: 13 }}
											/>
											<input
												className="input"
												aria-label="Project production URL"
												placeholder="Production URL"
												value={project.productionUrl}
												onChange={(e) =>
													updateProject(
														project.id,
														"productionUrl",
														e.target.value,
													)
												}
												onBlur={() => saveProject(project.id)}
												style={{ fontSize: 13 }}
											/>
										</div>
										{project.isNew && draftError?.id === project.id && (
											<div
												role="alert"
												style={{
													display: "flex",
													alignItems: "center",
													gap: 6,
													marginTop: 10,
													color: "#ef4444",
													fontSize: 13,
												}}
											>
												<AlertCircle size={14} /> {draftError.message}
											</div>
										)}
										{project.isNew && (
											<div
												style={{
													display: "flex",
													justifyContent: "flex-end",
													marginTop: 10,
												}}
											>
												<button
													onClick={() => createProject(project.id)}
													disabled={creatingProjectId === project.id}
													className="btn btn-primary btn-sm"
												>
													<Save size={14} />{" "}
													{creatingProjectId === project.id
														? "Creating…"
														: "Create Project"}
												</button>
											</div>
										)}
									</div>
								))}
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
