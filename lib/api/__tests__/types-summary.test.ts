import { describe, expect, it } from "vitest";
import { mapApiDeveloperToFrontend } from "@/lib/api/types";
import type { ApiDeveloperSummary } from "@/lib/api/types";

describe("listing payload mapping", () => {
	it("maps summary payloads without profile-only fields to safe defaults", () => {
		const summary: ApiDeveloperSummary = {
			id: "dev-1",
			name: "Ada Lovelace",
			username: "ada",
			seniority: "SENIOR",
			role: "Frontend Developer",
			bio: null,
			location: null,
			experienceYears: 7,
			avatarStyle: "ABSTRACT",
			avatarSeed: "seed-ada",
			status: "BUSY",
			remoteOk: true,
			featured: false,
			skills: [{ skill: { name: "TypeScript", category: "LANGUAGE" } }],
		};

		const developer = mapApiDeveloperToFrontend(summary);

		expect(developer).toMatchObject({
			readme: "",
			projects: [],
			skills: [{ name: "TypeScript", category: "language" }],
			social: {
				github: undefined,
				linkedin: undefined,
				twitter: undefined,
				website: undefined,
			},
		});
	});
});
