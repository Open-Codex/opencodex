// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import ProfileError from "../error";

describe("ProfileError", () => {
	it("shows an error state instead of a not-found page and offers retry", async () => {
		const user = userEvent.setup();
		const reset = vi.fn();

		render(<ProfileError error={new Error("Service unavailable")} reset={reset} />);

		expect(screen.getByText("Unable to load this profile")).toBeInTheDocument();
		expect(screen.queryByText(/not found/i)).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: /try again/i }));
		expect(reset).toHaveBeenCalledOnce();
	});
});
