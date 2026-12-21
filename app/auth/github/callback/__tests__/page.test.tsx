// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { replace, login, exchangeGithubCode } = vi.hoisted(() => ({
	replace: vi.fn(),
	login: vi.fn(),
	exchangeGithubCode: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace }),
}));

vi.mock("@/components/providers/AuthContext", () => ({
	useAuth: () => ({ login }),
}));

vi.mock("@/lib/api/auth.service", () => ({
	AuthService: { exchangeGithubCode },
}));

import GithubCallbackPage from "../page";

describe("GithubCallbackPage", () => {
	beforeEach(() => {
		replace.mockClear();
		login.mockClear();
		exchangeGithubCode.mockReset();
		window.history.replaceState(null, "", "/auth/github/callback");
	});

	afterEach(() => {
		window.history.replaceState(null, "", "/");
	});

	it("exchanges the fragment code, stores the token and redirects to the dashboard", async () => {
		window.history.replaceState(
			null,
			"",
			"/auth/github/callback#code=exchange-code",
		);
		exchangeGithubCode.mockResolvedValue({ access_token: "jwt-token" });

		render(<GithubCallbackPage />);

		await waitFor(() =>
			expect(exchangeGithubCode).toHaveBeenCalledWith("exchange-code"),
		);
		await waitFor(() => expect(login).toHaveBeenCalledWith("jwt-token"));
		expect(replace).toHaveBeenCalledWith("/dashboard");
	});

	it("shows a friendly message for an unlinked account without exchanging", async () => {
		window.history.replaceState(
			null,
			"",
			"/auth/github/callback?error=not_linked",
		);

		render(<GithubCallbackPage />);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent(/not linked to an OpenCodex account/i);
		expect(exchangeGithubCode).not.toHaveBeenCalled();
		expect(
			screen.getByRole("link", { name: /back to sign in/i }),
		).toHaveAttribute("href", "/login");
	});

	it("shows a generic error when the exchange fails", async () => {
		window.history.replaceState(
			null,
			"",
			"/auth/github/callback#code=bad-code",
		);
		exchangeGithubCode.mockRejectedValue(new Error("401"));

		render(<GithubCallbackPage />);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			/couldn't complete GitHub sign-in/i,
		);
		expect(login).not.toHaveBeenCalled();
	});

	it("shows an error when the callback has neither a code nor an error", async () => {
		render(<GithubCallbackPage />);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			/couldn't complete GitHub sign-in/i,
		);
		expect(exchangeGithubCode).not.toHaveBeenCalled();
	});
});
