// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AboutPage from "../about/page";
import PrivacyPage from "../privacy/page";

describe("analytics disclosure", () => {
	it("discloses Google Analytics 4 in the privacy policy without the old contradictions", () => {
		const { container } = render(<PrivacyPage />);
		const text = container.textContent ?? "";

		expect(text).toContain("Google Analytics 4");
		expect(text).toContain("_ga_X33ZHKR5M8");
		expect(text).toContain("Google's Privacy Policy");
		expect(text).toContain("Google Analytics opt-out browser add-on");
		expect(text).toContain("Analytics cookies are disabled by default");
		expect(text).toContain("Cookie settings");
		expect(text).not.toContain("We do not use tracking cookies, analytics cookies");
		expect(text).not.toContain("We do not integrate any third-party analytics");
	});

	it("keeps the About page consistent with GA4 usage", () => {
		const { container } = render(<AboutPage />);
		const text = container.textContent ?? "";

		expect(text).toContain("Google Analytics");
		expect(text).not.toContain("we don't track you");
	});
});
