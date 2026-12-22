// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/components/providers/AuthContext", () => ({
	useAuth: () => ({ login: vi.fn() }),
}));

import { getGithubLoginUrl } from "@/lib/api/auth.service";
import LoginPage from "../page";

describe("LoginPage", () => {
	it("marks password recovery as coming soon without a dead link", () => {
		render(<LoginPage />);

		const note = screen.getByText(/Forgot password\?/i);
		expect(note).toHaveTextContent(/coming soon/i);
		expect(
			screen.queryByRole("link", { name: /forgot password/i }),
		).not.toBeInTheDocument();
		expect(document.querySelector('a[href="#"]')).toBeNull();
	});

	it("offers GitHub sign-in with the API OAuth start URL", () => {
		render(<LoginPage />);

		const githubLink = screen.getByRole("link", {
			name: /sign in with github/i,
		});
		expect(githubLink).toHaveAttribute("href", getGithubLoginUrl());
	});
});
