// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { push, paramsRef } = vi.hoisted(() => ({
	push: vi.fn(),
	paramsRef: { current: new URLSearchParams() },
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
	usePathname: () => "/explore",
	useSearchParams: () => paramsRef.current,
}));

import { FilterSidebar } from "../FilterSidebar";

describe("FilterSidebar", () => {
	beforeEach(() => {
		push.mockClear();
		paramsRef.current = new URLSearchParams();
	});

	it("pushes the selected filter and drops the page param", async () => {
		const user = userEvent.setup();
		paramsRef.current = new URLSearchParams("page=2");
		render(<FilterSidebar />);

		await user.click(screen.getByRole("button", { name: "React" }));

		await waitFor(() =>
			expect(push).toHaveBeenCalledWith("/explore?stack=React"),
		);
	});

	it("marks active filters with aria-pressed and toggles them off", async () => {
		const user = userEvent.setup();
		paramsRef.current = new URLSearchParams("stack=React");
		render(<FilterSidebar />);

		const react = screen.getByRole("button", { name: "React" });
		expect(react).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByRole("button", { name: "Python" })).toHaveAttribute(
			"aria-pressed",
			"false",
		);

		await user.click(react);

		await waitFor(() => expect(push).toHaveBeenCalledWith("/explore"));
	});

	it("clears every filter from the header action", async () => {
		const user = userEvent.setup();
		paramsRef.current = new URLSearchParams("stack=React&seniority=SENIOR&page=2");
		render(<FilterSidebar />);

		await user.click(screen.getByRole("button", { name: /clear/i }));

		await waitFor(() => expect(push).toHaveBeenCalledWith("/explore"));
	});

	it("exposes filter group state and labels the technology search", async () => {
		const user = userEvent.setup();
		render(<FilterSidebar />);

		const technology = screen.getByRole("button", { name: "Technology" });
		expect(technology).toHaveAttribute("aria-expanded", "true");
		expect(technology).toHaveAttribute("aria-controls");
		expect(
			screen.getByRole("textbox", { name: "Search technology" }),
		).toBeInTheDocument();

		await user.click(technology);

		expect(technology).toHaveAttribute("aria-expanded", "false");
		expect(
			screen.queryByRole("textbox", { name: "Search technology" }),
		).not.toBeInTheDocument();
	});
});
