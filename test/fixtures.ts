import type { ApiDeveloperPublic } from "@/lib/api/types";
import type { Developer } from "@/lib/types";

// The public profile schema has no `email`; the fixture accepts an optional
// one so tests can prove the mapper drops fields outside the public contract.
export type ApiDeveloperFixture = ApiDeveloperPublic & {
	email?: string;
	githubLinked?: boolean;
	githubUsername?: string | null;
};

export function apiDeveloper(
	overrides: Partial<ApiDeveloperFixture> = {},
): ApiDeveloperFixture {
	return {
		id: "dev-1",
		name: "Ada Lovelace",
		username: "ada",
		seniority: "SENIOR",
		role: "Frontend Developer",
		bio: null,
		readme: null,
		location: null,
		experienceYears: 7,
		avatarStyle: "ABSTRACT",
		avatarSeed: "seed-ada",
		status: "BUSY",
		remoteOk: true,
		featured: false,
		githubUrl: "https://github.com/ada",
		linkedinUrl: null,
		twitterUrl: null,
		portfolioUrl: "https://ada.dev",
		createdAt: "2026-12-12T10:00:00.000Z",
		updatedAt: "2026-12-12T10:00:00.000Z",
		skills: [],
		projects: [],
		...overrides,
	};
}

export function developer(overrides: Partial<Developer> = {}): Developer {
	return {
		id: "dev-1",
		username: "ada",
		name: "Ada Lovelace",
		seniority: "Senior",
		role: "Frontend Developer",
		avatarStyle: "geometric",
		avatarSeed: "seed-ada",
		location: "Remote",
		country: "United Kingdom",
		languages: ["English"],
		bio: "Mathematician and first programmer.",
		readme: "",
		skills: [],
		projects: [],
		social: { github: "https://github.com/ada" },
		availability: "available",
		yearsOfExperience: 7,
		openToRemote: true,
		featured: false,
		...overrides,
	};
}
