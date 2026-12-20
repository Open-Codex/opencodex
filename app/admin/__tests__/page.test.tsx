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

function baseApi(
  endpoint: string,
  options?: RequestInit,
): Promise<unknown> {
  if (endpoint === "/skill") {
    return Promise.resolve(catalogueSkills.map((skill) => ({ ...skill })));
  }
  if (endpoint.startsWith("/developer?")) {
    return Promise.resolve({
      data: [
        apiDeveloper({
          id: "dev-1",
          name: "Ada Lovelace",
          username: "ada",
          featured: false,
        }),
        apiDeveloper({
          id: "dev-2",
          name: "Grace Hopper",
          username: "grace",
          featured: true,
        }),
      ],
      meta: { total: 2, page: 1, lastPage: 1 },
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

async function openEditForm(user: ReturnType<typeof userEvent.setup>) {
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

  it("loads developers and skills and toggles featured with feedback", async () => {
    const user = userEvent.setup();
    render(<AdminPage />);

    const adaToggle = await screen.findByRole("button", {
      name: "Featured status for Ada Lovelace",
    });
    expect(adaToggle).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByRole("button", { name: "Featured status for Grace Hopper" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("typescript")).toBeInTheDocument();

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
