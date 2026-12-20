import { describe, expect, it } from "vitest";
import {
	availabilityFromApi,
	mapApiDeveloperToFrontend,
	seniorityToApi,
	statusToApi,
} from "@/lib/api/types";
import { apiDeveloper } from "@/test/fixtures";

describe("mapApiDeveloperToFrontend", () => {
	it("maps wire enums to their display values", () => {
		const developer = mapApiDeveloperToFrontend(apiDeveloper());

		expect(developer.seniority).toBe("Senior");
		expect(developer.availability).toBe("busy");
		expect(developer.avatarStyle).toBe("abstract");
	});

	it("maps the remaining fields and drops the public email", () => {
		const developer = mapApiDeveloperToFrontend(
			apiDeveloper({ email: "ada@example.com" }),
		);

		expect(developer).toMatchObject({
			id: "dev-1",
			username: "ada",
			name: "Ada Lovelace",
			role: "Frontend Developer",
			avatarSeed: "seed-ada",
			yearsOfExperience: 7,
			openToRemote: true,
			featured: false,
		});
		expect(developer).not.toHaveProperty("email");
	});

	it("normalizes nulls and absent relations", () => {
		const developer = mapApiDeveloperToFrontend(apiDeveloper());

		expect(developer.bio).toBe("");
		expect(developer.readme).toBe("");
		expect(developer.location).toBe("");
		expect(developer.skills).toEqual([]);
		expect(developer.projects).toEqual([]);
		expect(developer.social).toEqual({
			github: "https://github.com/ada",
			linkedin: undefined,
			twitter: undefined,
			website: "https://ada.dev",
		});
	});

	it("lowercases the skill category and defaults it to tool", () => {
		const developer = mapApiDeveloperToFrontend(
			apiDeveloper({
				skills: [
					{ skill: { name: "TypeScript", category: "LANGUAGE" } },
					{ skill: { name: "Figma" } },
				],
			}),
		);

		expect(developer.skills).toEqual([
			{ name: "TypeScript", category: "language" },
			{ name: "Figma", category: "tool" },
		]);
	});

	it("maps projects and omits missing urls", () => {
		const developer = mapApiDeveloperToFrontend(
			apiDeveloper({
				projects: [
					{
						id: "proj-1",
						title: "Talent Hub",
						description: "A directory",
						repoUrl: "https://github.com/ada/hub",
						productionUrl: null,
					},
				],
			}),
		);

		expect(developer.projects).toEqual([
			{
				id: "proj-1",
				title: "Talent Hub",
				description: "A directory",
				repoUrl: "https://github.com/ada/hub",
				productionUrl: undefined,
				tags: [],
			},
		]);
	});

	it("falls back to safe defaults for unknown enum values", () => {
		const developer = mapApiDeveloperToFrontend(
			apiDeveloper({ seniority: "UNKNOWN", status: "UNKNOWN", avatarStyle: "UNKNOWN" }),
		);

		expect(developer.seniority).toBe("Mid");
		expect(developer.availability).toBe("available");
		expect(developer.avatarStyle).toBe("geometric");
	});
});

describe("wire enum helpers", () => {
	it("converts display values to their uppercase wire format", () => {
		expect(seniorityToApi("Senior")).toBe("SENIOR");
		expect(seniorityToApi("Principal")).toBe("PRINCIPAL");
		expect(statusToApi("available")).toBe("AVAILABLE");
		expect(statusToApi("unavailable")).toBe("UNAVAILABLE");
	});

	it("uppercases values that are already in wire format", () => {
		expect(seniorityToApi("staff")).toBe("STAFF");
		expect(statusToApi("busy")).toBe("BUSY");
	});

	it("maps wire availability statuses to their display values", () => {
		expect(availabilityFromApi("AVAILABLE")).toBe("available");
		expect(availabilityFromApi("BUSY")).toBe("busy");
		expect(availabilityFromApi("UNAVAILABLE")).toBe("unavailable");
		expect(availabilityFromApi("UNKNOWN")).toBe("available");
	});
});
