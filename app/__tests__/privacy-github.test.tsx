// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PrivacyPage from "../privacy/page";

describe("GitHub account linking disclosure", () => {
	it("explains the GitHub link data, purpose, encryption and unlink path", () => {
		const { container } = render(<PrivacyPage />);
		const text = container.textContent ?? "";

		expect(text).toContain("GitHub Account Linking");
		expect(text).toContain("immutable GitHub numeric account ID");
		expect(text).toContain("GitHub username");
		expect(text).toContain("access and refresh tokens");
		expect(text).toContain("encrypted at rest with AES-256-GCM");
		expect(text).toContain("sign in with GitHub");
		expect(text).toContain("Dashboard → Connected accounts");
		expect(text).toContain("Unlink GitHub");
		expect(text).toContain("email and password login keeps working");
		expect(text).toContain("Last updated: December 30, 2026");
	});
});
