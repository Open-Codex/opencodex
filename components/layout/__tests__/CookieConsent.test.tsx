// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CONSENT_STORAGE_KEY } from "@/lib/consent";

import { ConsentBanner } from "../CookieConsent";
import { Footer } from "../Footer";

function clearCookies() {
	for (const cookie of document.cookie.split(";")) {
		const name = cookie.trim().split("=")[0];
		if (name) {
			document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
		}
	}
}

describe("cookie consent banner", () => {
	beforeEach(() => {
		localStorage.clear();
		clearCookies();
		delete window.gtag;
	});

	it("shows the banner without a saved choice and grants analytics on accept", async () => {
		const gtag = vi.fn();
		window.gtag = gtag;
		const user = userEvent.setup();

		render(<ConsentBanner />);

		expect(
			screen.getByRole("dialog", { name: "Cookie consent" }),
		).toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Accept analytics" }),
		);

		expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe("granted");
		expect(gtag).toHaveBeenCalledWith("consent", "update", {
			ad_storage: "denied",
			ad_user_data: "denied",
			ad_personalization: "denied",
			analytics_storage: "granted",
		});
		expect(
			screen.queryByRole("dialog", { name: "Cookie consent" }),
		).not.toBeInTheDocument();
	});

	it("denies analytics and clears GA cookies on reject", async () => {
		const gtag = vi.fn();
		window.gtag = gtag;
		document.cookie = "_ga=GA1.2.123; path=/";
		document.cookie = "_ga_X33ZHKR5M8=GS2.1; path=/";
		const user = userEvent.setup();

		render(<ConsentBanner />);
		await user.click(
			screen.getByRole("button", { name: "Reject analytics" }),
		);

		expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe("denied");
		expect(gtag).toHaveBeenCalledWith("consent", "update", {
			ad_storage: "denied",
			ad_user_data: "denied",
			ad_personalization: "denied",
			analytics_storage: "denied",
		});
		expect(document.cookie).not.toContain("_ga=");
		expect(document.cookie).not.toContain("_ga_X33ZHKR5M8=");
		expect(
			screen.queryByRole("dialog", { name: "Cookie consent" }),
		).not.toBeInTheDocument();
	});

	it("stays hidden when a choice is already stored", () => {
		localStorage.setItem(CONSENT_STORAGE_KEY, "granted");
		const gtag = vi.fn();
		window.gtag = gtag;

		render(<ConsentBanner />);

		expect(
			screen.queryByRole("dialog", { name: "Cookie consent" }),
		).not.toBeInTheDocument();
		expect(gtag).not.toHaveBeenCalled();
	});

	it("reopens from the footer Cookie settings control and withdraws consent", async () => {
		localStorage.setItem(CONSENT_STORAGE_KEY, "granted");
		const gtag = vi.fn();
		window.gtag = gtag;
		document.cookie = "_ga=GA1.2.123; path=/";
		const user = userEvent.setup();

		render(
			<>
				<Footer />
				<ConsentBanner />
			</>,
		);

		expect(
			screen.queryByRole("dialog", { name: "Cookie consent" }),
		).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Cookie settings" }));

		expect(
			screen.getByRole("dialog", { name: "Cookie consent" }),
		).toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Reject analytics" }),
		);

		expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe("denied");
		expect(gtag).toHaveBeenCalledWith("consent", "update", {
			ad_storage: "denied",
			ad_user_data: "denied",
			ad_personalization: "denied",
			analytics_storage: "denied",
		});
		expect(document.cookie).not.toContain("_ga=");
		expect(
			screen.queryByRole("dialog", { name: "Cookie consent" }),
		).not.toBeInTheDocument();
	});
});
