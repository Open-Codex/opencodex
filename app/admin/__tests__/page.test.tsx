// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiDeveloper } from "@/test/fixtures";
import { ApiError } from "@/lib/api/client";

const { push, fetchApi, authState } = vi.hoisted(() => ({
  push: vi.fn(),
  fetchApi: vi.fn(),
  authState: {
    user: {
      userId: "admin-1",
      email: "admin@opencodex.app",
      systemRole: "ADMIN",
    },
    token: "test-token",
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/components/providers/AuthContext", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...actual, fetchApi };
});

import AdminPage from "../page";

const catalogueSkills = [
  { id: "skill-ts", name: "typescript", category: "LANGUAGE" },
  { id: "skill-react", name: "react", category: "FRAMEWORK" },
  { id: "skill-pg", name: "postgresql", category: "DATABASE" },
];

const developerFixtures = [
  {
    id: "dev-1",
    name: "Ada Lovelace",
    username: "ada",
    role: "Frontend Developer",
    featured: false,
  },
  {
    id: "dev-2",
    name: "Grace Hopper",
    username: "grace",
    role: "Backend Developer",
    featured: true,
  },
  ...Array.from({ length: 10 }, (_, index) => ({
    id: `dev-${index + 3}`,
    name: `Developer ${index + 3}`,
    username: `dev-${index + 3}`,
    role: `Platform Developer ${index + 3}`,
    featured: false,
  })),
];

function baseApi(
  endpoint: string,
  options?: RequestInit,
): Promise<unknown> {
  if (endpoint === "/skill") {
    return Promise.resolve(catalogueSkills.map((skill) => ({ ...skill })));
  }
  if (endpoint.startsWith("/developer?")) {
    const url = new URL(endpoint, "http://api.test");
    const page = Number(url.searchParams.get("page") ?? "1");
    const limit = Number(url.searchParams.get("limit") ?? "10");
    const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
    const matching = search
      ? developerFixtures.filter((developer) =>
          [developer.name, developer.username, developer.role].some((value) =>
            value.toLowerCase().includes(search),
          ),
        )
      : developerFixtures;
    const start = (page - 1) * limit;
    return Promise.resolve({
      data: matching.slice(start, start + limit).map((developer) =>
        apiDeveloper(developer),
      ),
      meta: {
        total: matching.length,
        page,
        lastPage: Math.ceil(matching.length / limit),
      },
    });
  }
  if (
    endpoint.startsWith("/developer/") &&
    endpoint.endsWith("/featured") &&
    options?.method === "PATCH"
  ) {
    const body = JSON.parse(String(options.body)) as { featured: boolean };
    const id = endpoint.split("/")[2];
    const developer =
      id === "dev-1"
        ? { name: "Ada Lovelace", username: "ada" }
        : { name: "Grace Hopper", username: "grace" };
    return Promise.resolve({ id, ...developer, featured: body.featured });
  }
  if (endpoint.startsWith("/skill/") && options?.method === "PATCH") {
    const body = JSON.parse(String(options.body)) as {
      name?: string;
      category?: string;
    };
    return Promise.resolve({
      id: endpoint.split("/")[2],
      name: (body.name ?? "").toLowerCase(),
      category: body.category,
    });
  }
  if (endpoint.startsWith("/skill/") && options?.method === "DELETE") {
    return Promise.resolve({ message: "Skill deleted" });
  }
  return Promise.reject(
    new Error(`Unexpected call: ${options?.method ?? "GET"} ${endpoint}`),
  );
}

function stubApi() {
  fetchApi.mockImplementation(baseApi);
}

function developerRequests(): Array<Record<string, string>> {
  return fetchApi.mock.calls
    .map(([endpoint]) => String(endpoint))
    .filter((endpoint) => endpoint.startsWith("/developer?"))
    .map((endpoint) =>
      Object.fromEntries(
        new URL(endpoint, "http://api.test").searchParams.entries(),
      ),
    );
}

async function openSkillsTab(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("tab", { name: "Skills" }));
}

async function openEditForm(user: ReturnType<typeof userEvent.setup>) {
  await openSkillsTab(user);
  await screen.findByText("typescript");
  await user.click(screen.getByRole("button", { name: "Edit typescript" }));
  const nameInput = screen.getByLabelText("Skill name for typescript");
  await user.clear(nameInput);
  await user.type(nameInput, "TypeScript 5");
  await user.selectOptions(
    screen.getByLabelText("Category for typescript"),
    "TOOL",
  );
  await user.click(screen.getByRole("button", { name: "Save changes" }));
}

describe("AdminPage", () => {
  beforeEach(() => {
    push.mockClear();
    fetchApi.mockReset();
    authState.user.systemRole = "ADMIN";
    stubApi();
  });

  it("loads developers and toggles featured with feedback", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);

    const adaToggle = await screen.findByRole("button", {
      name: "Featured status for Ada Lovelace",
    });
    expect(adaToggle).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByRole("button", { name: "Featured status for Grace Hopper" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(adaToggle);

    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith(
        "/developer/dev-1/featured",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ featured: true }),
        }),
      ),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Ada Lovelace is now featured.",
    );
    expect(
      screen.getByRole("button", { name: "Featured status for Ada Lovelace" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("exposes accessible tabs and shows the skill catalogue only on the Skills tab", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);

    const featuredTab = screen.getByRole("tab", {
      name: "Featured Developers",
    });
    const skillsTab = screen.getByRole("tab", { name: "Skills" });
    expect(featuredTab).toHaveAttribute("aria-selected", "true");
    expect(skillsTab).toHaveAttribute("aria-selected", "false");
    expect(
      screen.getByRole("tabpanel", { name: "Featured Developers" }),
    ).toBeInTheDocument();
    await screen.findByText("Ada Lovelace");
    expect(screen.queryByText("Skill Catalogue")).not.toBeInTheDocument();
    expect(screen.queryByText("typescript")).not.toBeInTheDocument();

    featuredTab.focus();
    await user.keyboard("{ArrowRight}");

    expect(skillsTab).toHaveAttribute("aria-selected", "true");
    expect(skillsTab).toHaveFocus();
    expect(screen.getByRole("tabpanel", { name: "Skills" })).toBeInTheDocument();
    expect(await screen.findByText("typescript")).toBeInTheDocument();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();

    await user.click(featuredTab);
    expect(featuredTab).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.queryByText("typescript")).not.toBeInTheDocument();
  });

  it("loads ten developers per page and searches only on submit", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);
    await screen.findByText("Ada Lovelace");

    expect(developerRequests()[0]).toMatchObject({ page: "1", limit: "10" });
    expect(developerRequests()[0]).not.toHaveProperty("search");
    expect(screen.getByText(/12 developers · Page 1 of 2/)).toBeInTheDocument();

    const searchInput = screen.getByLabelText("Search developers");
    await user.type(searchInput, "ada");
    expect(developerRequests()).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() => expect(developerRequests()).toHaveLength(2));
    expect(developerRequests()[1]).toMatchObject({
      page: "1",
      limit: "10",
      search: "ada",
    });
    expect(
      await screen.findByText(/1 matching developer for "ada"/),
    ).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.queryByText("Grace Hopper")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(developerRequests()).toHaveLength(3));
    expect(developerRequests()[2]).toMatchObject({ page: "1", limit: "10" });
    expect(developerRequests()[2]).not.toHaveProperty("search");
    expect(await screen.findByText("Grace Hopper")).toBeInTheDocument();
  });

  it("paginates ten developers at a time and keeps the active search across pages", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);
    await screen.findByText("Ada Lovelace");

    await user.type(screen.getByLabelText("Search developers"), "developer");
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(
      await screen.findByText(/12 matching developers for "developer"/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => {
      expect(developerRequests().at(-1)).toMatchObject({
        page: "2",
        limit: "10",
        search: "developer",
      });
    });
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeEnabled();
  });

  it("requires confirmation before editing and cancel leaves the skill untouched", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);

    await openEditForm(user);

    const confirmGroup = screen.getByRole("group", {
      name: "Confirm edit typescript",
    });
    expect(
      within(confirmGroup).getByText(
        'rename to "TypeScript 5" and move to Tool',
      ),
    ).toBeInTheDocument();
    expect(fetchApi).not.toHaveBeenCalledWith(
      "/skill/skill-ts",
      expect.anything(),
    );

    await user.click(
      within(confirmGroup).getByRole("button", { name: "Cancel" }),
    );

    expect(
      screen.queryByRole("group", { name: "Confirm edit typescript" }),
    ).not.toBeInTheDocument();
    expect(fetchApi).not.toHaveBeenCalledWith(
      "/skill/skill-ts",
      expect.anything(),
    );
    expect(screen.getByText("typescript")).toBeInTheDocument();
  });

  it("applies an edit only after confirmation and updates the catalogue", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);

    await openEditForm(user);

    const confirmGroup = screen.getByRole("group", {
      name: "Confirm edit typescript",
    });
    await user.click(
      within(confirmGroup).getByRole("button", {
        name: "Confirm edit typescript",
      }),
    );

    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith(
        "/skill/skill-ts",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ name: "TypeScript 5", category: "TOOL" }),
        }),
      ),
    );
    expect(await screen.findByText("typescript 5")).toBeInTheDocument();
    expect(screen.queryByText("typescript")).not.toBeInTheDocument();
    expect(await screen.findByRole("status")).toHaveTextContent(
      '"typescript 5" updated successfully',
    );
  });

  it("requires confirmation before deleting and removes the skill only after confirm", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);

    await openSkillsTab(user);
    await screen.findByText("react");
    await user.click(screen.getByRole("button", { name: "Delete react" }));

    const confirmGroup = screen.getByRole("group", {
      name: "Confirm delete react",
    });
    expect(
      within(confirmGroup).getByText(/every developer profile/i),
    ).toBeInTheDocument();
    expect(fetchApi).not.toHaveBeenCalledWith(
      "/skill/skill-react",
      expect.anything(),
    );

    await user.click(
      within(confirmGroup).getByRole("button", { name: "Cancel" }),
    );
    expect(screen.getByText("react")).toBeInTheDocument();
    expect(fetchApi).not.toHaveBeenCalledWith(
      "/skill/skill-react",
      expect.anything(),
    );

    await user.click(screen.getByRole("button", { name: "Delete react" }));
    await user.click(
      screen.getByRole("button", { name: "Confirm delete react" }),
    );

    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith(
        "/skill/skill-react",
        expect.objectContaining({ method: "DELETE" }),
      ),
    );
    expect(await screen.findByText('"react" deleted')).toBeInTheDocument();
    expect(screen.queryByText("react")).not.toBeInTheDocument();
  });

  it("shows API failures as an accessible alert", async () => {
    fetchApi.mockImplementation((endpoint, options) => {
      if (
        endpoint === "/developer/dev-1/featured" &&
        options?.method === "PATCH"
      ) {
        return Promise.reject(new ApiError(403, "Access denied"));
      }
      return baseApi(endpoint, options);
    });
    const user = userEvent.setup();
    render(<AdminPage />);

    await user.click(
      await screen.findByRole("button", {
        name: "Featured status for Ada Lovelace",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Access denied",
    );
    expect(
      screen.getByRole("button", { name: "Featured status for Ada Lovelace" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("redirects non-admin users without loading admin data", async () => {
    authState.user.systemRole = "USER";
    render(<AdminPage />);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(fetchApi).not.toHaveBeenCalled();
  });
});
