// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/client";
import { developer } from "@/test/fixtures";

const { getAll } = vi.hoisted(() => ({ getAll: vi.fn() }));

vi.mock("@/lib/api/developer.service", () => ({
	DeveloperService: { getAll },
}));

import { ExploreResults } from "../ExploreResults";

function firstPage(overrides: Parameters<typeof developer>[0][] = [{}]) {
	const data = overrides.map((item) => developer(item));
	return { data, total: data.length, page: 1, totalPages: 1 };
}

describe("ExploreResults", () => {
	beforeEach(() => {
		getAll.mockReset();
	});

	it("fetches and renders the matching developers", async () => {
		getAll.mockResolvedValue(firstPage());

		render(
			<ExploreResults filters={{ stack: "React" }} query={{ stack: "React" }} />,
		);

		expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
		expect(getAll).toHaveBeenCalledWith({ stack: "React" });
		expect(screen.getByText("1 developer found")).toBeInTheDocument();
	});

	it("shows the empty state when the API returns no results", async () => {
		getAll.mockResolvedValue({
			data: [],
			total: 0,
			page: 1,
			totalPages: 0,
		});

		render(<ExploreResults filters={{}} query={{}} />);

		expect(await screen.findByText("No developers found")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("shows an error state instead of an empty list and retries on demand", async () => {
		const user = userEvent.setup();
		getAll.mockRejectedValueOnce(new ApiError(429, "ThrottlerException"));

		render(<ExploreResults filters={{}} query={{}} />);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Too many requests");
		expect(screen.queryByText("No developers found")).not.toBeInTheDocument();

		getAll.mockResolvedValueOnce(
			firstPage([{ name: "Grace Hopper", username: "grace" }]),
		);
		await user.click(screen.getByRole("button", { name: /try again/i }));

		expect(await screen.findByText("Grace Hopper")).toBeInTheDocument();
		expect(getAll).toHaveBeenCalledTimes(2);
	});

	it("shows a generic error for non-rate-limit failures", async () => {
		getAll.mockRejectedValue(new ApiError(500, "Internal Server Error"));

		render(<ExploreResults filters={{}} query={{}} />);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			/couldn't load developers/i,
		);
		expect(screen.queryByText("No developers found")).not.toBeInTheDocument();
	});
});
