// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const API_URL = "http://api.test/api/v1";

function mockResponse(
	status: number,
	body: unknown,
	statusText = "",
): Response {
	return {
		ok: status >= 200 && status < 300,
		status,
		statusText,
		json: vi.fn(async () => body),
	} as unknown as Response;
}

function headersOf(init: RequestInit | undefined): Record<string, string> {
	return (init?.headers ?? {}) as Record<string, string>;
}

/**
 * `API_BASE` is resolved once at module load, so each test needs a fresh module
 * registry entry to control `NEXT_PUBLIC_API_URL`.
 */
async function loadClient(baseUrl: string | null = API_URL) {
	vi.resetModules();
	if (baseUrl === null) {
		vi.unstubAllEnvs();
		delete process.env.NEXT_PUBLIC_API_URL;
	} else {
		vi.stubEnv("NEXT_PUBLIC_API_URL", baseUrl);
	}
	return import("@/lib/api/client");
}

describe("fetchApi", () => {
	beforeEach(() => {
		localStorage.clear();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it("attaches the stored token as a Bearer header", async () => {
		localStorage.setItem("oct_token", "jwt-token");
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(200, { ok: true }));
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient();
		await fetchApi("/auth/login");

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe(`${API_URL}/auth/login`);
		expect(headersOf(init).Authorization).toBe("Bearer jwt-token");
	});

	it("omits the Authorization header when there is no token", async () => {
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(200, {}));
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient();
		await fetchApi("/skill");

		const [, init] = fetchMock.mock.calls[0];
		expect(headersOf(init)).not.toHaveProperty("Authorization");
	});

	it("sends JSON by default and keeps caller headers", async () => {
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(200, {}));
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient();
		await fetchApi("/skill", {
			method: "POST",
			body: JSON.stringify({ name: "React" }),
			headers: { "X-Trace": "abc" },
		});

		const [, init] = fetchMock.mock.calls[0];
		expect(headersOf(init)).toMatchObject({
			"Content-Type": "application/json",
			"X-Trace": "abc",
		});
		expect(init?.method).toBe("POST");
	});

	it("returns the parsed JSON body on success", async () => {
		const body = { access_token: "signed-token" };
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(200, body));
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient();

		await expect(
			fetchApi<{ access_token: string }>("/auth/login"),
		).resolves.toEqual(body);
	});

	it("throws ApiError with status, message and body on failure", async () => {
		const body = { message: "Invalid credentials", statusCode: 401 };
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(401, body, "Unauthorized"));
		vi.stubGlobal("fetch", fetchMock);

		const client = await loadClient();
		const error = await client.fetchApi("/auth/login").catch((e: unknown) => e);

		expect(error).toBeInstanceOf(client.ApiError);
		const apiError = error as InstanceType<typeof client.ApiError>;
		expect(apiError.name).toBe("ApiError");
		expect(apiError.status).toBe(401);
		expect(apiError.message).toBe("Invalid credentials");
		expect(apiError.body).toEqual(body);
	});

	it("falls back to statusText when the error body has no message", async () => {
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(500, {}, "Internal Server Error"));
		vi.stubGlobal("fetch", fetchMock);

		const client = await loadClient();
		const error = await client.fetchApi("/skill").catch((e: unknown) => e);

		expect(error).toBeInstanceOf(client.ApiError);
		expect((error as Error).message).toBe("Internal Server Error");
	});

	it("returns undefined on 204 without parsing the body", async () => {
		const json = vi.fn(async () => {
			throw new Error("204 must not be parsed");
		});
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue({
			ok: true,
			status: 204,
			statusText: "No Content",
			json,
		} as unknown as Response);
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient();

		await expect(fetchApi("/skill/me")).resolves.toBeUndefined();
		expect(json).not.toHaveBeenCalled();
	});

	it("defaults to no-store so authenticated and mutation requests are never cached", async () => {
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(200, {}));
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient();
		await fetchApi("/developer/me");

		const [, init] = fetchMock.mock.calls[0];
		expect(init?.cache).toBe("no-store");
		expect(init?.next).toBeUndefined();
	});

	it("forwards next.revalidate without adding a conflicting no-store", async () => {
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(200, {}));
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient();
		await fetchApi("/developer/ada", { next: { revalidate: 60 } });

		const [, init] = fetchMock.mock.calls[0];
		expect(init?.next).toEqual({ revalidate: 60 });
		expect(init?.cache).toBeUndefined();
	});

	it("falls back to the local API origin when NEXT_PUBLIC_API_URL is unset", async () => {
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse(200, {}));
		vi.stubGlobal("fetch", fetchMock);

		const { fetchApi } = await loadClient(null);
		await fetchApi("/health");

		const [url] = fetchMock.mock.calls[0];
		expect(url).toBe("http://localhost:5000/api/v1/health");
	});
});
