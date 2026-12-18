// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ContactPage from "../page";

const FALLBACK_ERROR =
	"Unable to send your message right now. Please try again later.";

describe("ContactPage", () => {
	let fetchMock: ReturnType<typeof vi.fn>;
	let user: ReturnType<typeof userEvent.setup>;

	beforeEach(() => {
		fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		user = userEvent.setup();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	async function fillForm() {
		await user.type(screen.getByPlaceholderText("Alice Chen"), "Ada Lovelace");
		await user.type(
			screen.getByPlaceholderText("alice@example.com"),
			"ada@example.com",
		);
		await user.type(
			screen.getByPlaceholderText("How can we help?"),
			"Question about OpenCodex",
		);
		await user.type(
			screen.getByPlaceholderText(/Tell us what's on your mind/i),
			"Hello from tests",
		);
	}

	it("sends the message and shows the success state", async () => {
		fetchMock.mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({ ok: true }),
		} as Response);

		render(<ContactPage />);
		await fillForm();
		await user.click(screen.getByRole("button", { name: /send message/i }));

		expect(fetchMock).toHaveBeenCalledWith("/api/contact", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				name: "Ada Lovelace",
				email: "ada@example.com",
				subject: "Question about OpenCodex",
				message: "Hello from tests",
			}),
		});
		expect(await screen.findByText("Message Sent!")).toBeInTheDocument();
	});

	it("keeps the form and shows an error when EmailJS fails", async () => {
		fetchMock.mockResolvedValue({
			ok: false,
			status: 502,
			json: async () => ({ error: FALLBACK_ERROR }),
		} as Response);

		render(<ContactPage />);
		await fillForm();
		await user.click(screen.getByRole("button", { name: /send message/i }));

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent(FALLBACK_ERROR);
		expect(alert).toHaveTextContent("contact@opencodex.app");
		expect(screen.queryByText("Message Sent!")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: /send message/i }),
		).toBeInTheDocument();
	});
});
