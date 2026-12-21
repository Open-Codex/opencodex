import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, fetchApi } from "@/lib/api/client";
import { DeveloperService } from "@/lib/api/developer.service";
import { apiDeveloper } from "@/test/fixtures";

vi.mock("@/lib/api/client", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/api/client")>();
	return { ...actual, fetchApi: vi.fn() };
});

const fetchApiMock = vi.mocked(fetchApi);

/** Query parameters of the single request the service made. */
function requestedParams(): Record<string, string> {
	const [endpoint] = fetchApiMock.mock.calls[0];
	return Object.fromEntries(new URL(endpoint, "http://api.test").searchParams);
}

function emptyPage() {
	return { data: [], meta: { total: 0, page: 1, lastPage: 0 } };
}

describe("DeveloperService.getAll", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("forwards the page and maps the API pagination", async () => {
		fetchApiMock.mockResolvedValue({
			data: [apiDeveloper()],
			meta: { total: 42, page: 3, lastPage: 5 },
		});

		const result = await DeveloperService.getAll({ page: 3, limit: 5 });

		expect(requestedParams()).toEqual({ page: "3", limit: "5" });
		expect(result).toMatchObject({ total: 42, page: 3, totalPages: 5 });
		expect(result.data[0].username).toBe("ada");
	});

	it("translates display filters to the wire format", async () => {
		fetchApiMock.mockResolvedValue(emptyPage());

		await DeveloperService.getAll({
			seniority: "Senior",
			availability: "available",
		});

		expect(requestedParams()).toEqual({
			limit: "9",
			seniority: "SENIOR",
			status: "AVAILABLE",
		});
	});

	it("forwards the remote toggle as remoteOk=true", async () => {
		fetchApiMock.mockResolvedValue(emptyPage());

		await DeveloperService.getAll({ remote: "true" });

		expect(requestedParams()).toEqual({ limit: "9", remoteOk: "true" });
	});

	it("always requests the configured limit", async () => {
		fetchApiMock.mockResolvedValue(emptyPage());

		await DeveloperService.getAll();

		expect(requestedParams()).toEqual({ limit: "9" });
	});

	it("forwards a trimmed search term and omits blank terms", async () => {
		fetchApiMock.mockResolvedValue(emptyPage());

		await DeveloperService.getAll({ search: "  ada  ", limit: 10 });
		expect(requestedParams()).toEqual({ limit: "10", search: "ada" });

		fetchApiMock.mockClear();
		await DeveloperService.getAll({ search: "   " });
		expect(requestedParams()).toEqual({ limit: "9" });
	});
});

describe("DeveloperService.getFeatured", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("maps featured developers and forwards the server cache option", async () => {
		fetchApiMock.mockResolvedValue([apiDeveloper()]);

		const featured = await DeveloperService.getFeatured({
			next: { revalidate: 300 },
		});

		expect(fetchApiMock).toHaveBeenCalledWith("/developer/featured?limit=6", {
			next: { revalidate: 300 },
		});
		expect(featured).toHaveLength(1);
		expect(featured[0].username).toBe("ada");
	});
});

describe("DeveloperService.getMe", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("requests the authenticated own profile", async () => {
		const payload = apiDeveloper({
			email: "ada@example.com",
			skills: [{ skill: { name: "TypeScript", category: "LANGUAGE" } }],
			projects: [
				{
					id: "proj-1",
					developerId: "dev-1",
					title: "Analytical Engine",
					description: "Mechanical computer",
					repoUrl: null,
					productionUrl: null,
					createdAt: "2026-12-12T10:00:00.000Z",
					updatedAt: "2026-12-12T10:00:00.000Z",
				},
			],
		});
		fetchApiMock.mockResolvedValue(payload);

		const developer = await DeveloperService.getMe();

		expect(fetchApiMock).toHaveBeenCalledWith("/developer/me");
		expect(developer).toEqual(payload);
	});
});

describe("DeveloperService.setFeatured", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("sends the featured flag to the admin endpoint", async () => {
		const payload = {
			id: "dev-1",
			username: "ada",
			name: "Ada Lovelace",
			featured: true,
		};
		fetchApiMock.mockResolvedValue(payload);

		const result = await DeveloperService.setFeatured("dev-1", true);

		expect(fetchApiMock).toHaveBeenCalledWith("/developer/dev-1/featured", {
			method: "PATCH",
			body: JSON.stringify({ featured: true }),
		});
		expect(result).toEqual(payload);
	});
});

describe("DeveloperService.getByUsername", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("requests the username and maps the profile", async () => {
		fetchApiMock.mockResolvedValue(
			apiDeveloper({ username: "ada", email: "ada@example.com" }),
		);

		const developer = await DeveloperService.getByUsername("ada");

		expect(fetchApiMock).toHaveBeenCalledWith("/developer/ada", {});
		expect(developer).toMatchObject({
			username: "ada",
			seniority: "Senior",
			availability: "busy",
		});
		expect(developer).not.toHaveProperty("email");
	});

	it("forwards the server cache option when requesting the profile", async () => {
		fetchApiMock.mockResolvedValue(apiDeveloper({ username: "ada" }));

		await DeveloperService.getByUsername("ada", {
			next: { revalidate: 60 },
		});

		expect(fetchApiMock).toHaveBeenCalledWith("/developer/ada", {
			next: { revalidate: 60 },
		});
	});

	it("returns null when the developer does not exist", async () => {
		fetchApiMock.mockRejectedValue(new ApiError(404, "Not Found"));

		await expect(DeveloperService.getByUsername("ghost")).resolves.toBeNull();
	});

	it("propagates any other API error", async () => {
		fetchApiMock.mockRejectedValue(new ApiError(500, "Internal Server Error"));

		await expect(DeveloperService.getByUsername("ada")).rejects.toBeInstanceOf(
			ApiError,
		);
	});
});
