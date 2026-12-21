// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { developer } from "@/test/fixtures";

const { getDeveloperByUsername } = vi.hoisted(() => ({
	getDeveloperByUsername: vi.fn(),
}));

vi.mock("@/lib/mock-actions", () => ({ getDeveloperByUsername }));

import ProfilePage from "../page";

describe("profile developer card export", () => {
	beforeEach(() => {
		getDeveloperByUsername.mockReset();
	});

	it("offers the accessible card export button on the public profile", async () => {
		getDeveloperByUsername.mockResolvedValue(
			developer({ name: "Ada Lovelace", username: "ada" }),
		);

		const element = await ProfilePage({
			params: Promise.resolve({ username: "ada" }),
			searchParams: Promise.resolve({}),
		});
		render(element);

		expect(
			screen.getByRole("button", { name: /download developer card/i }),
		).toBeEnabled();
		expect(screen.getByTestId("developer-card")).toHaveTextContent(
			"opencodex.app/p/ada",
		);
	});
});
