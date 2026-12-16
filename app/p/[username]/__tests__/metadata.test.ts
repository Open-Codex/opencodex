import { beforeEach, describe, expect, it, vi } from "vitest";

import { developer } from "@/test/fixtures";

const { getDeveloperByUsername } = vi.hoisted(() => ({
	getDeveloperByUsername: vi.fn(),
}));

vi.mock("@/lib/mock-actions", () => ({ getDeveloperByUsername }));

import { generateMetadata } from "../page";

const params = Promise.resolve({ username: "ada" });
const searchParams = Promise.resolve({});

describe("profile generateMetadata", () => {
	beforeEach(() => {
		getDeveloperByUsername.mockReset();
	});

	it("keeps the profile title and description and adds canonical, OG URL and large Twitter card", async () => {
		getDeveloperByUsername.mockResolvedValue(
			developer({
				username: "ada",
				name: "Ada Lovelace",
				seniority: "Senior",
				role: "Backend Engineer",
				bio: "Builds reliable APIs.",
			}),
		);

		const metadata = await generateMetadata({ params, searchParams });

		expect(metadata.title).toBe("Ada Lovelace — Senior Backend Engineer");
		expect(metadata.description).toBe("Builds reliable APIs.");
		expect(metadata.robots).toEqual({ index: true, follow: true });
		expect(metadata.alternates?.canonical).toBe("/p/ada");
		expect(metadata.openGraph?.url).toBe("/p/ada");
		expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
	});

	it("marks a missing developer as not found and not indexable", async () => {
		getDeveloperByUsername.mockResolvedValue(null);

		const metadata = await generateMetadata({ params, searchParams });

		expect(metadata.title).toBe("Developer Not Found");
		expect(metadata.robots).toEqual({ index: false, follow: false });
	});
});
