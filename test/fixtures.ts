import type { ApiDeveloper } from "@/lib/api/types";
import type { Developer } from "@/lib/types";

export function apiDeveloper(
	overrides: Partial<ApiDeveloper> = {},
): ApiDeveloper {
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
