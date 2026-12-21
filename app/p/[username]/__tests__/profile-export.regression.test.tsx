// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Seniority } from "@/lib/types";
import { developer } from "@/test/fixtures";

const { getDeveloperByUsername } = vi.hoisted(() => ({
	getDeveloperByUsername: vi.fn(),
}));

vi.mock("@/lib/mock-actions", () => ({ getDeveloperByUsername }));

import ProfilePage from "../page";

describe("profile developer card export regression probes", () => {
	beforeEach(() => getDeveloperByUsername.mockReset());

	it("renders the fallback card and export button with empty fields", async () => {
		getDeveloperByUsername.mockResolvedValue(
			developer({
				name: "   ",
				username: "ada",
				seniority: "" as Seniority,
				role: "",
				skills: [],
				avatarSeed: "",
			}),
		);
		render(
			await ProfilePage({
				params: Promise.resolve({ username: "ada" }),
				searchParams: Promise.resolve({}),
			}),
		);
		expect(
			screen.getByRole("button", { name: /download developer card/i }),
		).toBeEnabled();
		const card = screen.getByTestId("developer-card");
		expect(card).toHaveTextContent("@ada");
		expect(card).toHaveTextContent("opencodex.app/p/ada");
		expect(card.querySelector("svg")).not.toBeNull();
	});

	it("renders a truncated long name on the profile without crashing", async () => {
		getDeveloperByUsername.mockResolvedValue(
			developer({ name: "Ada " + "Lovelace ".repeat(20), username: "ada" }),
		);
		render(
			await ProfilePage({
				params: Promise.resolve({ username: "ada" }),
				searchParams: Promise.resolve({}),
			}),
		);
		const heading = screen.getByTestId("developer-card").querySelector("h2");
		expect((heading?.textContent ?? "").length).toBeLessThanOrEqual(48);
		expect(heading?.textContent?.endsWith("…")).toBe(true);
	});
});
