// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { developer } from "@/test/fixtures";
import { DeveloperGrid } from "../DeveloperGrid";

describe("DeveloperGrid", () => {
	it("keeps the active filters when paginating", () => {
		render(
			<DeveloperGrid
				developers={[developer()]}
				total={25}
				page={1}
				totalPages={3}
				query={{ stack: "React", seniority: "SENIOR" }}
			/>,
		);

		expect(screen.getByText("25 developers found")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "2" })).toHaveAttribute(
			"href",
			"?stack=React&seniority=SENIOR&page=2",
		);
		expect(screen.getByRole("link", { name: "3" })).toHaveAttribute(
			"href",
			"?stack=React&seniority=SENIOR&page=3",
		);
	});

	it("marks the active pagination page for assistive technology", () => {
		render(
			<DeveloperGrid
				developers={[developer()]}
				total={25}
				page={2}
				totalPages={3}
			/>,
		);

		expect(
			screen.getByRole("navigation", { name: "Pagination" }),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "2" })).toHaveAttribute(
			"aria-current",
			"page",
		);
		expect(screen.getByRole("link", { name: "1" })).not.toHaveAttribute(
			"aria-current",
		);
	});
});
