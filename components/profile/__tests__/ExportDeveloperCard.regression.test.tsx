// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Seniority } from "@/lib/types";
import { developer } from "@/test/fixtures";
import { SkillBadge } from "@/components/ui/SkillBadge";

const html2canvasMock = vi.hoisted(() => vi.fn());
vi.mock("html2canvas-pro", () => ({ default: html2canvasMock }));

import {
	buildCardFilename,
	ExportDeveloperCard,
	MAX_CARD_HEADLINE_LENGTH,
	MAX_CARD_NAME_LENGTH,
	truncateCardText,
} from "../ExportDeveloperCard";

const fakeCanvas = (
	blob: Blob | null = new Blob(["png"], { type: "image/png" }),
) =>
	({
		toBlob: vi.fn((callback: BlobCallback) => callback(blob)),
	}) as unknown as HTMLCanvasElement;

describe("ExportDeveloperCard regression probes", () => {
	let clickSpy: ReturnType<typeof vi.spyOn>;
	let revoke: ReturnType<typeof vi.fn>;
	let create: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		html2canvasMock.mockReset();
		html2canvasMock.mockResolvedValue(fakeCanvas());
		create = vi.fn(() => "blob:card");
		revoke = vi.fn();
		Object.defineProperty(URL, "createObjectURL", {
			configurable: true,
			writable: true,
			value: create,
		});
		Object.defineProperty(URL, "revokeObjectURL", {
			configurable: true,
			writable: true,
			value: revoke,
		});
		clickSpy = vi
			.spyOn(HTMLAnchorElement.prototype, "click")
			.mockImplementation(() => {});
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		clickSpy.mockRestore();
		vi.restoreAllMocks();
	});

	it("truncates name and headline at their limits, and keeps exact-limit text intact", () => {
		expect(truncateCardText("  abcdef  ", 6)).toBe("abcdef");
		expect(truncateCardText("abcdefg", 6)).toBe("abcde…");
		expect(truncateCardText("abc defg", 5)).toBe("abc…");
		const { rerender } = render(
			<ExportDeveloperCard
				developer={developer({ name: "A".repeat(MAX_CARD_NAME_LENGTH) })}
			/>,
		);
		let card = screen.getByTestId("developer-card");
		expect(card.querySelector("h2")?.textContent).toBe(
			"A".repeat(MAX_CARD_NAME_LENGTH),
		);

		rerender(
			<ExportDeveloperCard
				developer={developer({
					name: "Ada " + "Lovelace ".repeat(20),
					seniority: "Senior",
					role: "R".repeat(200),
				})}
			/>,
		);
		card = screen.getByTestId("developer-card");
		const heading = card.querySelector("h2")?.textContent ?? "";
		const headline = card.querySelector("h2 + p")?.textContent ?? "";
		expect(heading.length).toBeLessThanOrEqual(MAX_CARD_NAME_LENGTH);
		expect(heading.endsWith("…")).toBe(true);
		expect(headline.length).toBeLessThanOrEqual(MAX_CARD_HEADLINE_LENGTH);
		expect(headline.endsWith("…")).toBe(true);
	});

	it("handles blank fields, missing avatar seed, invalid categories and blank skills", () => {
		const { rerender } = render(
			<ExportDeveloperCard
				developer={developer({
					name: "   ",
					username: "ada",
					seniority: "" as Seniority,
					role: "",
					skills: [],
					avatarSeed: "",
				})}
			/>,
		);
		let card = screen.getByTestId("developer-card");
		expect(card).toHaveTextContent("@ada");
		expect(card).not.toHaveTextContent("Skills");
		expect(card.querySelector("linearGradient")?.getAttribute("id")).toBe(
			"geo-ada-bg",
		);

		rerender(
			<ExportDeveloperCard
				developer={developer({
					name: "",
					username: "",
					seniority: "   " as Seniority,
					role: "",
					avatarSeed: "",
					skills: [
						{ name: "  ", category: "language" },
						{ name: "Go", category: "bogus" as never },
					],
				})}
			/>,
		);
		card = screen.getByTestId("developer-card");
		expect(card).toHaveTextContent("Developer");
		expect(card).toHaveTextContent("opencodex.app");
		expect(card.querySelector("h2 + p")).toBeNull();
		expect(within(card).getByText("Go")).toBeTruthy();
		expect(card.querySelector("linearGradient")?.getAttribute("id")).toBe(
			"geo-opencodex-bg",
		);
	});

	it("sanitizes filenames for unsafe/empty usernames", () => {
		expect(buildCardFilename("Ada")).toBe("opencodex-ada-card.png");
		expect(buildCardFilename("../../etc/passwd")).toBe(
			"opencodex-etc-passwd-card.png",
		);
		expect(buildCardFilename('a"b\\c\nd')).toBe("opencodex-a-b-c-d-card.png");
		expect(buildCardFilename("---")).toBe("opencodex-developer-card.png");
		expect(buildCardFilename(undefined)).toBe("opencodex-developer-card.png");
	});

	it("removes the anchor, revokes the URL after the click, and recovers from a null blob", async () => {
		const user = userEvent.setup();
		render(<ExportDeveloperCard developer={developer({ username: "ada" })} />);
		const button = screen.getByRole("button", {
			name: "Download Developer Card",
		});

		html2canvasMock.mockResolvedValueOnce(fakeCanvas(null));
		await user.click(button);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Could not generate the card. Please try again.",
		);
		expect(create).not.toHaveBeenCalled();
		expect(clickSpy).not.toHaveBeenCalled();

		await user.click(button);
		await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));
		const anchor = clickSpy.mock.contexts[0] as HTMLAnchorElement;
		expect(anchor.download).toBe("opencodex-ada-card.png");
		expect(anchor.isConnected).toBe(false);
		await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:card"));
		expect(revoke.mock.invocationCallOrder[0]).toBeGreaterThan(
			clickSpy.mock.invocationCallOrder[0],
		);
		expect(screen.queryByRole("alert")).toBeNull();
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Download Developer Card" }),
			).toBeEnabled(),
		);
	});

	it("escapes hostile text and does not emit raw HTML or links in the card", () => {
		const evilName = "<img src=x onerror=alert(1)>";
		render(
			<ExportDeveloperCard
				developer={developer({
					name: evilName,
					username: '"><script>alert(1)</script>',
					role: "<b>role</b>",
					skills: [{ name: "<i>x</i>", category: "language" }],
				})}
			/>,
		);
		const card = screen.getByTestId("developer-card");
		for (const selector of ["img", "script", "b", "i", "a"]) {
			expect(card.querySelector(selector)).toBeNull();
		}
		expect(card).toHaveTextContent(evilName);
		expect(card).toHaveTextContent("<b>role</b>");
	});

	it("SSR renders the button and offscreen card without touching browser globals", () => {
		const html = renderToString(
			<ExportDeveloperCard
				developer={developer({ name: "Ada Lovelace", username: "ada" })}
			/>,
		);
		expect(html).toContain("Download Developer Card");
		expect(html).toContain("developer-card");
		expect(html).toContain("Ada Lovelace");
	});

	it("keeps existing SkillBadge sm/md styles unchanged", () => {
		const skill = { name: "TypeScript", category: "language" as const };
		const sm = render(<SkillBadge skill={skill} size="sm" />);
		expect(sm.container.firstElementChild).toHaveStyle({
			fontSize: "11px",
			padding: "2px 8px",
		});
		const md = render(<SkillBadge skill={skill} />);
		expect(md.container.firstElementChild).toHaveStyle({
			fontSize: "12px",
			padding: "3px 10px",
		});
		const lg = render(<SkillBadge skill={skill} size="lg" />);
		expect(lg.container.firstElementChild).toHaveStyle({
			fontSize: "18px",
			padding: "6px 14px",
		});
	});
});
