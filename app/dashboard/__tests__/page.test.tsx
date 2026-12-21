// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiDeveloper } from "@/test/fixtures";
import { ApiError } from "@/lib/api/client";

const { push, fetchApi, navigateToExternalUrl } = vi.hoisted(() => ({
	push: vi.fn(),
	fetchApi: vi.fn(),
	navigateToExternalUrl: vi.fn(),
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

vi.mock("@/lib/github-oauth", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/github-oauth")>();
	return { ...actual, navigateToExternalUrl };
});

import DashboardPage from "../page";

function stubApi(
	profileOverrides: Parameters<typeof apiDeveloper>[0] = {},
) {
	fetchApi.mockImplementation(
		(endpoint: string, options?: RequestInit): Promise<unknown> => {
			if (endpoint === "/developer/me" && options?.method !== "PATCH") {
				return Promise.resolve(
					apiDeveloper({
						skills: [{ skill: { name: "TypeScript", category: "LANGUAGE" } }],
						...profileOverrides,
					}),
				);
			}
			if (endpoint === "/developer/me" && options?.method === "PATCH") {
				return Promise.resolve(apiDeveloper());
			}
			if (endpoint === "/auth/github/link" && options?.method === "POST") {
				return Promise.resolve({
					authorizeUrl:
						"https://github.com/login/oauth/authorize?client_id=test&state=state-123",
				});
			}
			if (endpoint === "/auth/github/link" && options?.method === "DELETE") {
				return Promise.resolve({ message: "GitHub account unlinked" });
			}
			if (endpoint === "/skill/me" && options?.method === "POST") {
				return Promise.resolve(undefined);
			}
			if (endpoint === "/project/me") {
				return Promise.resolve([]);
			}
			if (endpoint === "/skill") {
				return Promise.resolve([
					{ id: "skill-rust", name: "Rust", category: "LANGUAGE" },
				]);
			}
			if (endpoint === "/project" && options?.method === "POST") {
				const body = JSON.parse(String(options.body));
				const errors: string[] = [];
				for (const [field, value] of [
					["repoUrl", body.repoUrl],
					["productionUrl", body.productionUrl],
				] as const) {
					if (value !== undefined && !/^https?:\/\//.test(value)) {
						errors.push(`${field} must be a URL address`);
					}
				}
				if (errors.length > 0) {
					return Promise.reject(
						new ApiError(400, errors.join(","), { message: errors }),
					);
				}
				return Promise.resolve({
					id: "project-created-1",
					title: body.title,
					description: body.description,
					repoUrl: body.repoUrl ?? null,
					productionUrl: body.productionUrl ?? null,
				});
			}
			return Promise.reject(
				new Error(`Unexpected call: ${options?.method ?? "GET"} ${endpoint}`),
			);
		},
	);
}

describe("DashboardPage", () => {
	beforeEach(() => {
		push.mockClear();
		navigateToExternalUrl.mockClear();
		fetchApi.mockReset();
		window.history.replaceState(null, "", "/");
		stubApi();
	});

	it("loads the own profile from GET /developer/me without scanning the directory", async () => {
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");

		const endpoints = fetchApi.mock.calls.map(([endpoint]) => String(endpoint));
		expect(endpoints).toContain("/developer/me");
		expect(
			endpoints.some((endpoint) => endpoint.startsWith("/developer?")),
		).toBe(false);
		expect(endpoints).not.toContain("/developer/ada");
		expect(screen.getByText("@ada")).toBeInTheDocument();
	});

	it("saves the profile with avatarStyle, avatarSeed, status, mapped seniority and URLs", async () => {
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
			avatarSeed: "seed-ada",
			status: "BUSY",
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

	it("lets the developer choose availability and sends the mapped status", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		const availability = screen.getByLabelText("Availability");
		expect(availability).toHaveValue("busy");

		await user.selectOptions(availability, "unavailable");
		expect(availability).toHaveValue("unavailable");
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
		expect(body.status).toBe("UNAVAILABLE");
	});

	it("saves an empty skills array when every skill is removed", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		const badge = await screen.findByText("TypeScript");
		const removeButton = badge.parentElement?.querySelector("button");
		if (!removeButton) throw new Error("Remove skill button not found");

		await user.click(removeButton);
		expect(screen.queryByText("TypeScript")).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: /save changes/i }));

		await waitFor(() =>
			expect(fetchApi).toHaveBeenCalledWith(
				"/skill/me",
				expect.objectContaining({
					method: "POST",
					body: JSON.stringify({ skills: [] }),
				}),
			),
		);
	});

	it("lets the developer edit avatarSeed and sends it in the profile payload", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		const seedInput = screen.getByLabelText("Avatar Seed");
		expect(seedInput).toHaveAttribute("maxlength", "64");

		await user.clear(seedInput);
		await user.type(seedInput, "new-seed");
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
		expect(body.avatarSeed).toBe("new-seed");
	});

	it("adds a project draft locally without creating it on the API", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /add project/i }));

		expect(screen.getByPlaceholderText("Project title")).toHaveValue("");
		expect(screen.getByPlaceholderText("Description…")).toHaveValue("");
		expect(
			fetchApi.mock.calls.some(
				([endpoint, options]) =>
					endpoint === "/project" &&
					(options as RequestInit | undefined)?.method === "POST",
			),
		).toBe(false);
	});

	it("does not PATCH a draft project on blur", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /add project/i }));
		const title = screen.getByPlaceholderText("Project title");
		await user.type(title, "Portfolio");
		await user.tab();

		expect(
			fetchApi.mock.calls.some(
				([endpoint, options]) =>
					String(endpoint).startsWith("/project/") &&
					["PATCH", "DELETE"].includes(
						(options as RequestInit | undefined)?.method ?? "",
					),
			),
		).toBe(false);
	});

	it("creates a draft project only when Create Project is submitted", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /add project/i }));
		await user.type(screen.getByPlaceholderText("Project title"), "OpenCodex");
		await user.type(
			screen.getByPlaceholderText("Description…"),
			"Talent hub",
		);
		await user.type(
			screen.getByPlaceholderText("GitHub URL"),
			"https://github.com/Open-Codex/opencodex",
		);
		await user.type(
			screen.getByPlaceholderText("Production URL"),
			"https://opencodex.app",
		);

		expect(
			fetchApi.mock.calls.some(
				([endpoint, options]) =>
					endpoint === "/project" &&
					(options as RequestInit | undefined)?.method === "POST",
			),
		).toBe(false);

		await user.click(
			screen.getByRole("button", { name: /create project/i }),
		);

		await waitFor(() =>
			expect(fetchApi).toHaveBeenCalledWith(
				"/project",
				expect.objectContaining({ method: "POST" }),
			),
		);
		const createCall = fetchApi.mock.calls.find(
			([endpoint, options]) =>
				endpoint === "/project" &&
				(options as RequestInit | undefined)?.method === "POST",
		);
		if (!createCall) throw new Error("POST /project was not called");
		expect(
			JSON.parse((createCall[1] as RequestInit).body as string),
		).toEqual({
			title: "OpenCodex",
			description: "Talent hub",
			repoUrl: "https://github.com/Open-Codex/opencodex",
			productionUrl: "https://opencodex.app",
		});
		expect(
			screen.queryByRole("button", { name: /create project/i }),
		).not.toBeInTheDocument();
	});

	it("discards a draft project locally without calling DELETE", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /add project/i }));
		expect(screen.getByPlaceholderText("Project title")).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: /discard draft/i }),
		);

		expect(
			screen.queryByPlaceholderText("Project title"),
		).not.toBeInTheDocument();
		expect(
			fetchApi.mock.calls.some(
				([endpoint, options]) =>
					String(endpoint).startsWith("/project/") &&
					(options as RequestInit | undefined)?.method === "DELETE",
			),
		).toBe(false);
	});

	it("does not create a draft project without a title", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /add project/i }));
		await user.click(
			screen.getByRole("button", { name: /create project/i }),
		);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Project title is required");
		expect(
			fetchApi.mock.calls.some(
				([endpoint, options]) =>
					endpoint === "/project" &&
					(options as RequestInit | undefined)?.method === "POST",
			),
		).toBe(false);
	});

	it("shows an inline error when creating a draft project with an invalid URL", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /add project/i }));
		await user.type(screen.getByPlaceholderText("Project title"), "OpenCodex");
		await user.type(
			screen.getByPlaceholderText("Description…"),
			"Talent hub",
		);
		await user.type(screen.getByPlaceholderText("GitHub URL"), "not-a-url");
		await user.click(
			screen.getByRole("button", { name: /create project/i }),
		);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Repository URL must be a valid URL");
		expect(screen.getByPlaceholderText("Project title")).toHaveValue(
			"OpenCodex",
		);
		expect(screen.getByPlaceholderText("GitHub URL")).toHaveValue("not-a-url");
		expect(
			screen.getByRole("button", { name: /create project/i }),
		).toBeInTheDocument();

		await user.clear(screen.getByPlaceholderText("GitHub URL"));
		await user.type(
			screen.getByPlaceholderText("GitHub URL"),
			"https://github.com/Open-Codex/opencodex",
		);
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: /create project/i }),
		);
		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: /create project/i }),
			).not.toBeInTheDocument(),
		);
	});

	it("associates profile and project fields with accessible labels", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		expect(screen.getByLabelText("Display Name")).toHaveValue("Ada Lovelace");
		expect(screen.getByLabelText("Seniority")).toBeInTheDocument();
		expect(screen.getByLabelText("Role")).toBeInTheDocument();
		expect(screen.getByLabelText("Availability")).toBeInTheDocument();
		expect(screen.getByLabelText("Short Bio")).toBeInTheDocument();
		expect(screen.getByLabelText("Location")).toBeInTheDocument();
		expect(screen.getByLabelText("Years of Experience")).toHaveValue(7);
		expect(screen.getByLabelText("Open to Remote Work")).toBeChecked();
		expect(screen.getByLabelText("GitHub URL")).toHaveValue(
			"https://github.com/ada",
		);
		expect(screen.getByLabelText("LinkedIn URL")).toBeInTheDocument();
		expect(screen.getByLabelText("Twitter / X URL")).toBeInTheDocument();
		expect(screen.getByLabelText("Personal Portfolio")).toHaveValue(
			"https://ada.dev",
		);
		expect(
			screen.getByLabelText("Search and add a skill"),
		).toBeInTheDocument();
		expect(screen.getByLabelText("README")).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: /add project/i }));
		expect(screen.getByLabelText("Project title")).toBeInTheDocument();
		expect(screen.getByLabelText("Project description")).toBeInTheDocument();
		expect(screen.getByLabelText("Project GitHub URL")).toBeInTheDocument();
		expect(
			screen.getByLabelText("Project production URL"),
		).toBeInTheDocument();
	});

	it("exposes pressed state on avatar style and README mode toggles", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");

		const geometric = screen.getByRole("button", { name: /geometric/i });
		const abstract = screen.getByRole("button", { name: /abstract/i });
		expect(abstract).toHaveAttribute("aria-pressed", "true");
		expect(geometric).toHaveAttribute("aria-pressed", "false");

		await user.click(geometric);
		expect(geometric).toHaveAttribute("aria-pressed", "true");
		expect(abstract).toHaveAttribute("aria-pressed", "false");

		const edit = screen.getByRole("button", { name: /edit/i });
		const preview = screen.getByRole("button", { name: /preview/i });
		expect(edit).toHaveAttribute("aria-pressed", "true");
		expect(preview).toHaveAttribute("aria-pressed", "false");

		await user.click(preview);
		expect(preview).toHaveAttribute("aria-pressed", "true");
		expect(edit).toHaveAttribute("aria-pressed", "false");
	});

	it("adds a skill from the suggestions with the keyboard and labels remove actions", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		expect(
			screen.getByRole("button", { name: "Remove TypeScript" }),
		).toBeInTheDocument();

		const search = screen.getByLabelText("Search and add a skill");
		await user.click(search);
		await user.type(search, "Rust");

		const option = await screen.findByRole("button", { name: "Rust" });
		await user.tab();
		expect(option).toHaveFocus();
		await user.keyboard("{Enter}");

		expect(
			screen.queryByRole("button", { name: "Rust" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Remove Rust" }),
		).toBeInTheDocument();
	});

	it("announces profile save errors in the top alert", async () => {
		fetchApi.mockImplementation(
			(endpoint: string, options?: RequestInit): Promise<unknown> => {
				if (endpoint === "/developer/me" && options?.method === "PATCH") {
					return Promise.reject(new Error("Save failed"));
				}
				if (endpoint === "/developer/me") {
					return Promise.resolve(apiDeveloper());
				}
				if (endpoint === "/project/me" || endpoint === "/skill") {
					return Promise.resolve([]);
				}
				return Promise.reject(new Error(`Unexpected call: ${endpoint}`));
			},
		);
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		await user.click(screen.getByRole("button", { name: /save changes/i }));

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Save failed");
	});

	it("starts GitHub linking from the connected accounts section", async () => {
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		expect(
			screen.getByText(/connect your github account to sign in with github/i),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: /connect github/i }));

		await waitFor(() =>
			expect(fetchApi).toHaveBeenCalledWith(
				"/auth/github/link",
				expect.objectContaining({ method: "POST" }),
			),
		);
		expect(navigateToExternalUrl).toHaveBeenCalledWith(
			"https://github.com/login/oauth/authorize?client_id=test&state=state-123",
		);
	});

	it("unlinks GitHub only after inline confirmation", async () => {
		stubApi({ githubLinked: true, githubUsername: "octocat" });
		const user = userEvent.setup();
		render(<DashboardPage />);

		await screen.findByText(/connected as @octocat/i);
		await user.click(screen.getByRole("button", { name: /unlink github/i }));

		expect(
			screen.getByRole("group", { name: /confirm unlinking github/i }),
		).toBeInTheDocument();
		expect(
			fetchApi.mock.calls.some(
				([endpoint, options]) =>
					endpoint === "/auth/github/link" &&
					(options as RequestInit | undefined)?.method === "DELETE",
			),
		).toBe(false);

		await user.click(screen.getByRole("button", { name: /confirm unlink/i }));

		await waitFor(() =>
			expect(fetchApi).toHaveBeenCalledWith(
				"/auth/github/link",
				expect.objectContaining({ method: "DELETE" }),
			),
		);
		expect(await screen.findByRole("status")).toHaveTextContent(
			/GitHub account unlinked/i,
		);
		expect(
			screen.getByRole("button", { name: /connect github/i }),
		).toBeInTheDocument();
	});

	it("shows GitHub link feedback after returning from GitHub", async () => {
		window.history.replaceState(null, "", "/dashboard?github=linked");
		render(<DashboardPage />);

		await screen.findByDisplayValue("Ada Lovelace");
		expect(screen.getByRole("status")).toHaveTextContent(
			/GitHub account connected/i,
		);
		expect(window.location.search).toBe("");
	});

	it("handles a linked GitHub account without a stored username", async () => {
		stubApi({ githubLinked: true, githubUsername: null });
		render(<DashboardPage />);

		expect(await screen.findByText("Connected")).toBeInTheDocument();
		expect(screen.queryByText(/connected as @$/i)).not.toBeInTheDocument();
	});
});
