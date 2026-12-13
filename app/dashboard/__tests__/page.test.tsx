// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiDeveloper } from "@/test/fixtures";

const { push, fetchApi } = vi.hoisted(() => ({
	push: vi.fn(),
	fetchApi: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
}));

vi.mock("@/components/providers/AuthContext", () => {
	const user = {
		userId: "dev-1",
		email: "ada@example.com",
		systemRole: "USER",
	};
	return {
		useAuth: () => ({
			user,
			token: "test-token",
			isLoading: false,
			login: vi.fn(),
			logout: vi.fn(),
		}),
	};
});

vi.mock("@/lib/api/client", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/api/client")>();
	return { ...actual, fetchApi };
});

import DashboardPage from "../page";

function stubApi() {
	fetchApi.mockImplementation(
		(endpoint: string, options?: RequestInit): Promise<unknown> => {
			if (endpoint === "/developer?limit=50") {
				return Promise.resolve({
					data: [apiDeveloper()],
					meta: { total: 1, page: 1, lastPage: 1 },
				});
			}
			if (endpoint === "/developer/ada") {
				return Promise.resolve(
					apiDeveloper({
						skills: [{ skill: { name: "TypeScript", category: "LANGUAGE" } }],
					}),
				);
			}
			if (endpoint === "/developer/me" && options?.method === "PATCH") {
				return Promise.resolve(apiDeveloper());
			}
			if (endpoint === "/skill/me" && options?.method === "POST") {
				return Promise.resolve(undefined);
			}
			if (endpoint === "/project/me" || endpoint === "/skill") {
				return Promise.resolve([]);
			}
			return Promise.reject(
				new Error(`Unexpected call: ${options?.method ?? "GET"} ${endpoint}`),
			);
		},
	);
}

describe("DashboardPage", () => {
	beforeEach(() => {
		localStorage.clear();
		push.mockClear();
		fetchApi.mockReset();

		const payload = btoa(
			JSON.stringify({
				sub: "dev-1",
				email: "ada@example.com",
				systemRole: "USER",
			}),
		);
		localStorage.setItem("oct_token", `header.${payload}.signature`);
		stubApi();
	});

	it("saves the profile with avatarStyle, mapped seniority and URLs", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /save changes/i }));

		await waitFor(() =>
			expect(fetchApi).toHaveBeenCalledWith(
				"/developer/me",
				expect.objectContaining({ method: "PATCH" }),
			),
		);

		const patchCall = fetchApi.mock.calls.find(
			([endpoint, options]) =>
				endpoint === "/developer/me" && options?.method === "PATCH",
		);
		if (!patchCall) throw new Error("PATCH /developer/me was not called");

		const body = JSON.parse((patchCall[1] as RequestInit).body as string);
		expect(body).toEqual({
			name: "Ada Lovelace",
			seniority: "SENIOR",
			role: "Frontend Developer",
			bio: "",
			readme: "",
			location: "",
			experienceYears: 7,
			avatarStyle: "ABSTRACT",
			remoteOk: true,
			githubUrl: "https://github.com/ada",
			linkedinUrl: null,
			twitterUrl: null,
			portfolioUrl: "https://ada.dev",
		});

		expect(fetchApi).toHaveBeenCalledWith(
			"/skill/me",
			expect.objectContaining({
				method: "POST",
				body: JSON.stringify({ skills: ["TypeScript"] }),
			}),
		);
	});
});
