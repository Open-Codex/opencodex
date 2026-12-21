import type {
	Developer,
	Skill,
	Project,
	Availability,
	Seniority,
	AvatarStyle,
} from "../types";
import type { components } from "./openapi.gen";

// ── Wire contract (generated) ──
//
// Aliases over the OpenAPI types generated from talent-api's `openapi.json`
// by `pnpm api-types:generate` (scripts/api-types.mjs). Never hand-write wire
// shapes here: change the API DTO/Swagger and regenerate.

type Schemas = components["schemas"];

export type ApiSkill = Schemas["SkillResponseDto"];
export type ApiSkillNested = Schemas["DeveloperSkillEntity"];
export type ApiProject = Schemas["ProjectResponseDto"];
export type ApiDeveloperSummary = Schemas["DeveloperSummaryDto"];
export type ApiDeveloperPublic = Schemas["DeveloperPublicProfileDto"];
export type ApiDeveloperProfile = Schemas["DeveloperProfileDto"];
export type ApiDeveloperOwn = Schemas["DeveloperOwnDto"];
export type ApiPaginatedResponse = Schemas["DeveloperListResponseDto"];
export type ApiDeveloperFeatured = Schemas["DeveloperFeaturedResponseDto"];
export type ApiMessageResponse = Schemas["MessageResponseDto"];
export type ApiSkillUpdate = Schemas["UpdateSkillDto"];
export type ApiGithubAuthorizeUrl = Schemas["GithubAuthorizeUrlDto"];

// ── Enum maps ──

const SENIORITY_MAP: Record<string, Seniority> = {
	JUNIOR: "Junior",
	MID: "Mid",
	SENIOR: "Senior",
	STAFF: "Staff",
	LEAD: "Lead",
	PRINCIPAL: "Principal",
};

const SENIORITY_REVERSE: Record<string, string> = {
	Junior: "JUNIOR",
	Mid: "MID",
	Senior: "SENIOR",
	Staff: "STAFF",
	Lead: "LEAD",
	Principal: "PRINCIPAL",
};

const STATUS_MAP: Record<string, Availability> = {
	AVAILABLE: "available",
	BUSY: "busy",
	UNAVAILABLE: "unavailable",
};

const STATUS_REVERSE: Record<string, string> = {
	available: "AVAILABLE",
	busy: "BUSY",
	unavailable: "UNAVAILABLE",
};

const AVATAR_MAP: Record<string, AvatarStyle> = {
	GEOMETRIC: "geometric",
	ABSTRACT: "abstract",
};

// ── Transformers ──

export function mapApiDeveloperToFrontend(
	api: ApiDeveloperSummary | ApiDeveloperPublic,
): Developer {
	const skills: Skill[] = (api.skills ?? []).map((s) => ({
		name: s.skill.name,
		category: (s.skill.category?.toLowerCase() ?? "tool") as Skill["category"],
	}));

	// Listing payloads (DeveloperSummaryDto) omit projects, README and social
	// URLs; only the public profile carries them.
	const projects: Project[] =
		"projects" in api
			? (api.projects ?? []).map((p) => ({
					id: p.id,
					title: p.title,
					description: p.description,
					repoUrl: p.repoUrl ?? undefined,
					productionUrl: p.productionUrl ?? undefined,
					tags: [],
				}))
			: [];

	const readme = "readme" in api ? api.readme : null;
	const githubUrl = "githubUrl" in api ? api.githubUrl : null;
	const linkedinUrl = "linkedinUrl" in api ? api.linkedinUrl : null;
	const twitterUrl = "twitterUrl" in api ? api.twitterUrl : null;
	const portfolioUrl = "portfolioUrl" in api ? api.portfolioUrl : null;

	return {
		id: api.id,
		username: api.username,
		name: api.name,
		seniority: SENIORITY_MAP[api.seniority] ?? "Mid",
		role: api.role,
		avatarStyle: AVATAR_MAP[api.avatarStyle] ?? "geometric",
		avatarSeed: api.avatarSeed,
		location: api.location ?? "",
		country: "",
		languages: [],
		bio: api.bio ?? "",
		readme: readme ?? "",
		skills,
		projects,
		social: {
			github: githubUrl ?? undefined,
			linkedin: linkedinUrl ?? undefined,
			twitter: twitterUrl ?? undefined,
			website: portfolioUrl ?? undefined,
		},
		availability: availabilityFromApi(api.status),
		yearsOfExperience: api.experienceYears,
		openToRemote: api.remoteOk,
		featured: api.featured,
	};
}

export function availabilityFromApi(status: string): Availability {
	return STATUS_MAP[status] ?? "available";
}

export function seniorityToApi(s: string): string {
	return SENIORITY_REVERSE[s] ?? s.toUpperCase();
}

export function statusToApi(s: string): string {
	return STATUS_REVERSE[s] ?? s.toUpperCase();
}
