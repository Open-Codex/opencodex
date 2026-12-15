import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, fetchApi } from "@/lib/api/client";
import {
	getDeveloperByUsername,
	getFeaturedDevelopers,
} from "@/lib/mock-actions";
import { apiDeveloper } from "@/test/fixtures";

vi.mock("@/lib/api/client", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/api/client")>();
	return { ...actual, fetchApi: vi.fn() };
});

const fetchApiMock = vi.mocked(fetchApi);

describe("public data helpers", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("requests featured developers with the five minute server cache", async () => {
		fetchApiMock.mockResolvedValue([apiDeveloper()]);

		const featured = await getFeaturedDevelopers();

		expect(fetchApiMock).toHaveBeenCalledWith(
			"/developer/featured?limit=6",
			{ next: { revalidate: 300 } },
		);
		expect(featured[0].username).toBe("ada");
	});

	it("propagates featured API failures instead of returning an empty list", async () => {
		fetchApiMock.mockRejectedValue(new ApiError(503, "Service Unavailable"));

		await expect(getFeaturedDevelopers()).rejects.toBeInstanceOf(ApiError);
	});

	it("requests a public profile with the one minute server cache", async () => {
		fetchApiMock.mockResolvedValue(apiDeveloper());

		const developer = await getDeveloperByUsername("ada");

		expect(fetchApiMock).toHaveBeenCalledWith("/developer/ada", {
			next: { revalidate: 60 },
		});
		expect(developer?.username).toBe("ada");
	});

	it("returns null only for a missing profile and propagates other failures", async () => {
		fetchApiMock.mockRejectedValueOnce(new ApiError(404, "Not Found"));
		await expect(getDeveloperByUsername("ghost")).resolves.toBeNull();

		fetchApiMock.mockRejectedValueOnce(new ApiError(429, "Too Many Requests"));
		await expect(getDeveloperByUsername("ada")).rejects.toBeInstanceOf(ApiError);
	});
});
