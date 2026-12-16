import { describe, expect, it } from "vitest";

import robots from "../robots";

describe("robots", () => {
	it("disallows the real private routes and keeps the sitemap on the production domain", () => {
		const result = robots();
		const rules = result.rules as {
			userAgent: string;
			allow?: string;
			disallow?: string | string[];
		};

		expect(rules.userAgent).toBe("*");
		expect(rules.allow).toBe("/");
		expect(rules.disallow).toEqual([
			"/dashboard",
			"/admin",
			"/login",
			"/register",
		]);
		expect(result.sitemap).toBe("https://opencodex.app/sitemap.xml");
	});
});
