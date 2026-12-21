// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Seniority } from "@/lib/types";
import { developer } from "@/test/fixtures";

const html2canvasMock = vi.hoisted(() => vi.fn());

vi.mock("html2canvas-pro", () => ({ default: html2canvasMock }));

import {
	ExportDeveloperCard,
	MAX_CARD_NAME_LENGTH,
	MAX_CARD_SKILLS,
} from "../ExportDeveloperCard";

function fakeCanvas() {
	return {
		toBlob: vi.fn((callback: BlobCallback) => {
			callback(new Blob(["png"], { type: "image/png" }));
		}),
	} as unknown as HTMLCanvasElement;
}

describe("ExportDeveloperCard", () => {
	let createObjectURL: ReturnType<typeof vi.fn>;
	let revokeObjectURL: ReturnType<typeof vi.fn>;
	let clickSpy: ReturnType<typeof vi.spyOn>;
	let consoleError: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		html2canvasMock.mockReset();
		html2canvasMock.mockResolvedValue(fakeCanvas());
		createObjectURL = vi.fn(() => "blob:card-url");
		revokeObjectURL = vi.fn();
		Object.defineProperty(URL, "createObjectURL", {
			configurable: true,
			writable: true,
			value: createObjectURL,
		});
		Object.defineProperty(URL, "revokeObjectURL", {
			configurable: true,
			writable: true,
			value: revokeObjectURL,
		});
		clickSpy = vi
			.spyOn(HTMLAnchorElement.prototype, "click")
			.mockImplementation(() => {});
		consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		clickSpy.mockRestore();
		consoleError.mockRestore();
	});

	it("renders an accessible export button and the card with name, role, seniority, skills and URL", () => {
		render(
			<ExportDeveloperCard
				developer={developer({
					name: "Ada Lovelace",
					username: "ada",
					seniority: "Senior",
					role: "Backend Engineer",
					skills: [
						{ name: "TypeScript", category: "language" },
						{ name: "React", category: "framework" },
					],
				})}
			/>,
		);

		expect(
			screen.getByRole("button", { name: /download developer card/i }),
		).toBeEnabled();

		const card = screen.getByTestId("developer-card");
		expect(card).toHaveTextContent("Ada Lovelace");
		expect(card).toHaveTextContent("Senior Backend Engineer");
		expect(card).toHaveTextContent("TypeScript");
		expect(card).toHaveTextContent("React");
		expect(card).toHaveTextContent("opencodex.app/p/ada");
	});

	it("exports the card as a PNG with html2canvas-pro and downloads it", async () => {
		const user = userEvent.setup();
		const fake = fakeCanvas();
		html2canvasMock.mockResolvedValue(fake);

		render(
			<ExportDeveloperCard
				developer={developer({ username: "ada", name: "Ada Lovelace" })}
			/>,
		);

		const card = screen.getByTestId("developer-card");
		await user.click(
			screen.getByRole("button", { name: /download developer card/i }),
		);

		await waitFor(() => expect(html2canvasMock).toHaveBeenCalledTimes(1));
		expect(html2canvasMock).toHaveBeenCalledWith(card, {
			scale: 2,
			backgroundColor: "#07070f",
			logging: false,
		});
		expect(fake.toBlob).toHaveBeenCalledWith(expect.any(Function), "image/png");
		expect(createObjectURL).toHaveBeenCalledTimes(1);
		const clickedAnchor = clickSpy.mock.contexts[0] as
			| HTMLAnchorElement
			| undefined;
		expect(clickedAnchor).toBeDefined();
		expect(clickedAnchor?.download).toBe("opencodex-ada-card.png");
		expect(clickedAnchor?.href).toContain("blob:card-url");
		await waitFor(() =>
			expect(revokeObjectURL).toHaveBeenCalledWith("blob:card-url"),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: /download developer card/i }),
			).toBeEnabled(),
		);
	});

	it("disables the button and announces progress while the capture runs", async () => {
		const user = userEvent.setup();
		let resolveCanvas!: (canvas: HTMLCanvasElement) => void;
		html2canvasMock.mockImplementationOnce(
			() =>
				new Promise<HTMLCanvasElement>((resolve) => {
					resolveCanvas = resolve;
				}),
		);

		render(<ExportDeveloperCard developer={developer()} />);

		await user.click(
			screen.getByRole("button", { name: /download developer card/i }),
		);

		const busyButton = screen.getByRole("button", { name: /generating card/i });
		expect(busyButton).toBeDisabled();
		expect(busyButton).toHaveAttribute("aria-busy", "true");

		resolveCanvas(fakeCanvas());

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: /download developer card/i }),
			).toBeEnabled(),
		);
	});

	it("tolerates empty fields by falling back to the username and omitting empty sections", () => {
		const { rerender } = render(
			<ExportDeveloperCard
				developer={developer({
					name: "",
					username: "ada",
					seniority: "" as Seniority,
					role: "",
					skills: [],
				})}
			/>,
		);

		const card = screen.getByTestId("developer-card");
		expect(card).toHaveTextContent("@ada");
		expect(card).toHaveTextContent("opencodex.app/p/ada");
		expect(card).not.toHaveTextContent("Skills");

		rerender(
			<ExportDeveloperCard
				developer={developer({
					name: "",
					username: "",
					seniority: "" as Seniority,
					role: "",
					skills: [],
				})}
			/>,
		);

		const emptyCard = screen.getByTestId("developer-card");
		expect(emptyCard).toHaveTextContent("Developer");
		expect(emptyCard).toHaveTextContent("opencodex.app");
	});

	it("truncates long names so they fit the card", () => {
		const longName = `Ada ${"Lovelace ".repeat(20)}`.trim();
		render(
			<ExportDeveloperCard developer={developer({ name: longName })} />,
		);

		const heading = screen.getByTestId("developer-card").querySelector("h2");
		expect(heading).not.toBeNull();
		expect(heading?.textContent?.endsWith("…")).toBe(true);
		expect((heading?.textContent ?? "").length).toBeLessThanOrEqual(
			MAX_CARD_NAME_LENGTH,
		);
		expect(screen.getByTestId("developer-card")).not.toHaveTextContent(longName);
	});

	it("caps the number of skills and shows how many are hidden", () => {
		const skills = Array.from({ length: MAX_CARD_SKILLS + 3 }, (_, index) => ({
			name: `Skill ${index + 1}`,
			category: "tool" as const,
		}));

		render(<ExportDeveloperCard developer={developer({ skills })} />);

		const card = screen.getByTestId("developer-card");
		expect(card).toHaveTextContent(`Skill ${MAX_CARD_SKILLS}`);
		expect(card).not.toHaveTextContent(`Skill ${MAX_CARD_SKILLS + 1}`);
		expect(card).toHaveTextContent("+3 more");
	});

	it("shows an accessible error and re-enables the button when the capture fails", async () => {
		const user = userEvent.setup();
		html2canvasMock.mockRejectedValueOnce(new Error("capture failed"));

		render(<ExportDeveloperCard developer={developer()} />);

		await user.click(
			screen.getByRole("button", { name: /download developer card/i }),
		);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent(
			"Could not generate the card. Please try again.",
		);
		expect(clickSpy).not.toHaveBeenCalled();
		expect(
			screen.getByRole("button", { name: /download developer card/i }),
		).toBeEnabled();
	});
});
