import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "../route";

const SERVICE_ID = "service_test";
const TEMPLATE_ID = "template_test";
const PUBLIC_KEY = "public_test";

function jsonRequest(body: unknown): Request {
	return new Request("http://localhost/api/contact", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe("POST /api/contact", () => {
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		vi.stubEnv("PUBLIC_EMAILJS_SERVICE_ID", SERVICE_ID);
		vi.stubEnv("PUBLIC_EMAILJS_TEMPLATE_ID", TEMPLATE_ID);
		vi.stubEnv("PUBLIC_EMAILJS_PUBLIC_KEY", PUBLIC_KEY);
		vi.stubEnv("EMAILJS_PRIVATE_KEY", "");
		fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("sends the message through EmailJS and returns ok", async () => {
		fetchMock.mockResolvedValue(new Response("OK", { status: 200 }));

		const res = await POST(
			jsonRequest({
				name: " Ada ",
				email: " ada@example.com ",
				subject: " Hello ",
				message: "Hello there",
			}),
		);

		expect(res.status).toBe(200);
		await expect(res.json()).resolves.toEqual({ ok: true });
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe("https://api.emailjs.com/api/v1.0/email/send");
		expect(init.method).toBe("POST");
		expect(JSON.parse(String(init.body))).toEqual({
			service_id: SERVICE_ID,
			template_id: TEMPLATE_ID,
			user_id: PUBLIC_KEY,
			template_params: {
				name: "Ada",
				email: "ada@example.com",
				subject: "Hello",
				message: "Hello there",
			},
		});
	});

	it("includes the private key as accessToken when EmailJS strict mode is on", async () => {
		vi.stubEnv("EMAILJS_PRIVATE_KEY", "private_test");
		fetchMock.mockResolvedValue(new Response("OK", { status: 200 }));

		const res = await POST(
			jsonRequest({
				name: "Ada",
				email: "ada@example.com",
				subject: "Hello",
				message: "Hello",
			}),
		);

		expect(res.status).toBe(200);
		const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(JSON.parse(String(init.body))).toMatchObject({
			accessToken: "private_test",
		});
	});

	it("rejects invalid payloads without calling EmailJS", async () => {
		const res = await POST(
			jsonRequest({
				name: "",
				email: "not-an-email",
				subject: "Hello",
				message: "",
			}),
		);

		expect(res.status).toBe(400);
		expect(fetchMock).not.toHaveBeenCalled();
		await expect(res.json()).resolves.toMatchObject({
			error: expect.any(String),
		});
	});

	it("rejects a missing or too-long subject", async () => {
		const missing = await POST(
			jsonRequest({
				name: "Ada",
				email: "ada@example.com",
				subject: "   ",
				message: "Hello",
			}),
		);
		expect(missing.status).toBe(400);
		await expect(missing.json()).resolves.toEqual({
			error: "Subject is required.",
		});

		const tooLong = await POST(
			jsonRequest({
				name: "Ada",
				email: "ada@example.com",
				subject: "S".repeat(201),
				message: "Hello",
			}),
		);
		expect(tooLong.status).toBe(400);
		await expect(tooLong.json()).resolves.toEqual({
			error: "Subject is too long.",
		});
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("rejects a non-JSON body", async () => {
		const res = await POST(
			new Request("http://localhost/api/contact", {
				method: "POST",
				body: "not json",
			}),
		);

		expect(res.status).toBe(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("returns 500 when EmailJS environment variables are missing", async () => {
		vi.stubEnv("PUBLIC_EMAILJS_SERVICE_ID", "");

		const res = await POST(
			jsonRequest({
				name: "Ada",
				email: "ada@example.com",
				subject: "Hello",
				message: "Hello",
			}),
		);

		expect(res.status).toBe(500);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("returns 502 when EmailJS rejects the message", async () => {
		fetchMock.mockResolvedValue(new Response("Forbidden", { status: 403 }));

		const res = await POST(
			jsonRequest({
				name: "Ada",
				email: "ada@example.com",
				subject: "Hello",
				message: "Hello",
			}),
		);

		expect(res.status).toBe(502);
		await expect(res.json()).resolves.toEqual({
			error:
				"Unable to send your message right now. Please try again later.",
		});
	});

	it("returns 502 when the EmailJS request throws", async () => {
		fetchMock.mockRejectedValue(new Error("network down"));

		const res = await POST(
			jsonRequest({
				name: "Ada",
				email: "ada@example.com",
				subject: "Hello",
				message: "Hello",
			}),
		);

		expect(res.status).toBe(502);
	});
});
