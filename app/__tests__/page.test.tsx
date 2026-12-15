// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { developer } from "@/test/fixtures";

const { getFeaturedDevelopers } = vi.hoisted(() => ({
	getFeaturedDevelopers: vi.fn(),
}));

vi.mock("@/lib/mock-actions", () => ({ getFeaturedDevelopers }));

import HomePage from "../page";

describe("HomePage featured section", () => {
	beforeEach(() => {
		getFeaturedDevelopers.mockReset();
	});

	it("shows an error message when the API fails instead of an empty grid", async () => {
		getFeaturedDevelopers.mockRejectedValue(new Error("API down"));

		render(await HomePage());

		expect(
			screen.getByText("Unable to load featured developers"),
		).toBeInTheDocument();
		expect(
			screen.queryByText("No featured developers yet."),
		).not.toBeInTheDocument();
	});

	it("distinguishes an empty featured list from an error", async () => {
		getFeaturedDevelopers.mockResolvedValue([]);

		render(await HomePage());

		expect(screen.getByText("No featured developers yet.")).toBeInTheDocument();
		expect(
			screen.queryByText("Unable to load featured developers"),
		).not.toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("renders featured developers when the request succeeds", async () => {
		getFeaturedDevelopers.mockResolvedValue([
			developer({ name: "Grace Hopper", username: "grace" }),
		]);

		render(await HomePage());

		expect(screen.getByText("Grace Hopper")).toBeInTheDocument();
		expect(
			screen.queryByText("Unable to load featured developers"),
		).not.toBeInTheDocument();
	});
});
