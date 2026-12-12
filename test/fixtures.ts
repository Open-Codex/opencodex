import type { ApiDeveloper } from "@/lib/api/types";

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
