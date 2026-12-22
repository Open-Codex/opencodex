// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const API_URL = "http://api.test/api/v1";

function mockResponse(body: unknown): Response {
	return {
		ok: true,
		status: 200,
		statusText: "OK",
		json: vi.fn(async () => body),
	} as unknown as Response;
}

async function loadAuthService() {
	vi.resetModules();
	vi.stubEnv("NEXT_PUBLIC_API_URL", API_URL);
	return import("@/lib/api/auth.service");
}

describe("AuthService GitHub helpers", () => {
	beforeEach(() => {
		localStorage.clear();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it("builds the GitHub login URL and calls the exchange/link/unlink endpoints", async () => {
		const fetchMock = vi.fn<typeof globalThis.fetch>();
		fetchMock.mockResolvedValue(mockResponse({ access_token: "jwt" }));
		vi.stubGlobal("fetch", fetchMock);

		const { AuthService, getGithubLoginUrl } = await loadAuthService();

		expect(getGithubLoginUrl()).toBe(`${API_URL}/auth/github/login`);

		await AuthService.exchangeGithubCode("code-1");
		expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}/auth/github/exchange`);
		expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe("POST");
		expect(
			JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string),
		).toEqual({ code: "code-1" });

		await AuthService.startGithubLink();
		expect(fetchMock.mock.calls[1][0]).toBe(`${API_URL}/auth/github/link`);
		expect((fetchMock.mock.calls[1][1] as RequestInit).method).toBe("POST");
		expect((fetchMock.mock.calls[1][1] as RequestInit).credentials).toBe(
			"include",
		);

		await AuthService.unlinkGithub();
		expect(fetchMock.mock.calls[2][0]).toBe(`${API_URL}/auth/github/link`);
		expect((fetchMock.mock.calls[2][1] as RequestInit).method).toBe("DELETE");
	});
});
