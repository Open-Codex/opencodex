import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, fetchApi } from "@/lib/api/client";
import { DeveloperService } from "@/lib/api/developer.service";
import { apiDeveloper } from "@/test/fixtures";

vi.mock("@/lib/api/client", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/api/client")>();
	return { ...actual, fetchApi: vi.fn() };
});

const fetchApiMock = vi.mocked(fetchApi);

describe("DeveloperService.getAll", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("maps the API pagination into the domain result", async () => {
		fetchApiMock.mockResolvedValue({
			data: [apiDeveloper()],
			meta: { total: 42, page: 3, lastPage: 5 },
		});

		const result = await DeveloperService.getAll({ page: 3, limit: 5 });

		expect(result.total).toBe(42);
		expect(result.page).toBe(3);
		expect(result.totalPages).toBe(5);
		expect(result.data).toHaveLength(1);
		expect(result.data[0].username).toBe("ada");
	});

	it("translates display filters to the wire format", async () => {
		fetchApiMock.mockResolvedValue({
			data: [],
			meta: { total: 0, page: 1, lastPage: 0 },
		});

		await DeveloperService.getAll({
			seniority: "Senior",
			availability: "available",
		});

		expect(fetchApiMock).toHaveBeenCalledWith(
			"/developer?limit=9&seniority=SENIOR&status=AVAILABLE",
		);
	});

	it("always requests the configured limit", async () => {
		fetchApiMock.mockResolvedValue({
			data: [],
			meta: { total: 0, page: 1, lastPage: 0 },
		});

		await DeveloperService.getAll();

		expect(fetchApiMock).toHaveBeenCalledWith("/developer?limit=9");
	});
});

describe("DeveloperService.getByUsername", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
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
