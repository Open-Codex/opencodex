import { describe, expect, it } from "vitest";
import {
	githubCallbackErrorMessage,
	githubLinkFeedback,
	parseGithubCallbackParams,
} from "@/lib/github-oauth";

describe("githubCallbackErrorMessage", () => {
	it("maps known callback errors to friendly messages", () => {
		expect(githubCallbackErrorMessage("not_linked")).toMatch(/not linked/i);
		expect(githubCallbackErrorMessage("access_denied")).toMatch(/cancelled/i);
		expect(githubCallbackErrorMessage("invalid_state")).toMatch(/expired/i);
		expect(githubCallbackErrorMessage("oauth_failed")).toMatch(
			/couldn't complete GitHub sign-in/i,
		);
	});

	it("falls back to a generic message for unknown or missing errors", () => {
		expect(githubCallbackErrorMessage("unknown")).toMatch(
			/couldn't complete GitHub sign-in/i,
		);
		expect(githubCallbackErrorMessage(null)).toMatch(
			/couldn't complete GitHub sign-in/i,
		);
	});

	it("ignores inherited object properties in error keys", () => {
		for (const key of ["__proto__", "constructor", "toString"]) {
			const message = githubCallbackErrorMessage(key);
			expect(typeof message).toBe("string");
			expect(message).toBe(
				"We couldn't complete GitHub sign-in. Please try again.",
			);
		}
	});
});

describe("parseGithubCallbackParams", () => {
	it("reads the exchange code from the fragment and the error from the query", () => {
		expect(parseGithubCallbackParams("#code=abc.def", "")).toEqual({
			code: "abc.def",
			error: null,
		});
		expect(parseGithubCallbackParams("", "?error=not_linked")).toEqual({
			code: null,
			error: "not_linked",
		});
		expect(parseGithubCallbackParams("", "")).toEqual({
			code: null,
			error: null,
		});
	});
});

describe("githubLinkFeedback", () => {
	it("maps linked and error redirects and ignores unrelated queries", () => {
		expect(githubLinkFeedback("?github=linked")).toEqual({
			type: "success",
			message: "GitHub account connected.",
		});
		expect(githubLinkFeedback("?github=error&reason=github_taken")).toEqual({
			type: "error",
			message:
				"That GitHub account is already linked to another OpenCodex account.",
		});
		expect(
			githubLinkFeedback("?github=error&reason=already_linked")?.message,
		).toMatch(/different GitHub account/i);
		expect(
			githubLinkFeedback("?github=error&reason=access_denied")?.message,
		).toMatch(/cancelled/i);
		expect(githubLinkFeedback("?github=error&reason=unknown")?.type).toBe(
			"error",
		);
		expect(githubLinkFeedback("?page=2")).toBeNull();
	});

	it("ignores inherited object properties in link error reasons", () => {
		for (const reason of ["__proto__", "constructor", "toString"]) {
			expect(
				githubLinkFeedback(`?github=error&reason=${reason}`),
			).toEqual({
				type: "error",
				message:
					"We couldn't connect your GitHub account. Please try again.",
			});
		}
	});
});
