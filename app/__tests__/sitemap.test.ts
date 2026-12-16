import { afterEach, describe, expect, it, vi } from "vitest";

import sitemap from "../sitemap";

function jsonResponse(body: unknown) {
	return {
		ok: true,
		status: 200,
		statusText: "OK",
		json: async () => body,
	} as Response;
}

describe("sitemap", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("includes every public profile and prioritizes featured developers", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = new URL(String(input));
			const page = Number(url.searchParams.get("page"));
			if (page === 1) {
				return jsonResponse({
					data: [
						{ username: "ada", featured: true },
						{ username: "grace", featured: false },
					],
					meta: { lastPage: 2 },
				});
			}
			return jsonResponse({
				data: [{ username: "linus", featured: false }],
				meta: { lastPage: 2 },
			});
		});
		vi.stubGlobal("fetch", fetchMock);

		const entries = await sitemap();
		const byUrl = new Map(entries.map((entry) => [entry.url, entry]));

		expect(byUrl.has("https://opencodex.app")).toBe(true);
		expect(byUrl.has("https://opencodex.app/explore")).toBe(true);
		expect(byUrl.has("https://opencodex.app/p/ada")).toBe(true);
		expect(byUrl.has("https://opencodex.app/p/grace")).toBe(true);
		expect(byUrl.has("https://opencodex.app/p/linus")).toBe(true);

		const featured = byUrl.get("https://opencodex.app/p/ada")!;
		const regular = byUrl.get("https://opencodex.app/p/grace")!;
		expect(featured.priority).toBeGreaterThan(regular.priority!);
		expect(featured.changeFrequency).toBe("daily");
		expect(regular.changeFrequency).toBe("monthly");
	});

	it("falls back to static pages when the API fails", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => {
				throw new Error("API down");
			}),
		);

		const entries = await sitemap();

		expect(entries.some((entry) => entry.url === "https://opencodex.app")).toBe(
			true,
		);
		expect(entries.some((entry) => entry.url.includes("/p/"))).toBe(false);
	});
});
