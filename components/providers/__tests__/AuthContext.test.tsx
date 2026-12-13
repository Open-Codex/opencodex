// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AuthProvider, useAuth } from "@/components/providers/AuthContext";

function encodeSegment(value: unknown): string {
	return btoa(JSON.stringify(value)).replace(/=+$/, "");
}

/** Builds an unsigned JWT: `AuthContext` only decodes the payload. */
function createToken(payload: Record<string, unknown>): string {
	return [
		encodeSegment({ alg: "HS256", typ: "JWT" }),
		encodeSegment(payload),
		"signature",
	].join(".");
}

function validPayload(overrides: Record<string, unknown> = {}) {
	return {
		sub: "user-1",
		email: "ada@example.com",
		systemRole: "ADMIN",
		exp: Math.floor(Date.now() / 1000) + 3600,
		...overrides,
	};
}

function renderAuth() {
	return renderHook(() => useAuth(), { wrapper: AuthProvider });
}

describe("AuthContext", () => {
	beforeEach(() => {
		localStorage.clear();
	});

	afterEach(() => {
		localStorage.clear();
	});

	it("hydrates the session from a stored token", async () => {
		const token = createToken(validPayload());
		localStorage.setItem("oct_token", token);

		const { result } = renderAuth();

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.token).toBe(token);
		expect(result.current.user).toEqual({
			userId: "user-1",
			email: "ada@example.com",
			systemRole: "ADMIN",
		});
	});

	it("starts logged out when nothing is stored", async () => {
		const { result } = renderAuth();

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.user).toBeNull();
		expect(result.current.token).toBeNull();
	});

	it("drops an expired token from storage", async () => {
		const token = createToken(
			validPayload({ exp: Math.floor(Date.now() / 1000) - 60 }),
		);
		localStorage.setItem("oct_token", token);

		const { result } = renderAuth();

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.user).toBeNull();
		expect(result.current.token).toBeNull();
		expect(localStorage.getItem("oct_token")).toBeNull();
	});

	it("drops a malformed token from storage", async () => {
		localStorage.setItem("oct_token", "not-a-jwt");

		const { result } = renderAuth();

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.user).toBeNull();
		expect(result.current.token).toBeNull();
		expect(localStorage.getItem("oct_token")).toBeNull();
	});

	it("defaults the system role to USER when the payload omits it", async () => {
		const token = createToken(validPayload({ systemRole: undefined }));
		localStorage.setItem("oct_token", token);

		const { result } = renderAuth();

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.user?.systemRole).toBe("USER");
	});

	it("login stores the token and exposes the user", async () => {
		const token = createToken(validPayload());
		const { result } = renderAuth();

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		act(() => result.current.login(token));

		expect(localStorage.getItem("oct_token")).toBe(token);
		expect(result.current.token).toBe(token);
		expect(result.current.user?.userId).toBe("user-1");
	});

	it("logout clears the session", async () => {
		const token = createToken(validPayload());
		localStorage.setItem("oct_token", token);

		const { result } = renderAuth();
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		act(() => result.current.logout());

		expect(result.current.user).toBeNull();
		expect(result.current.token).toBeNull();
		expect(localStorage.getItem("oct_token")).toBeNull();
	});
});
