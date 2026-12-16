import { describe, expect, it } from "vitest";

import {
	buildConsentDefaultScript,
	buildConsentUpdate,
	CONSENT_STORAGE_KEY,
	GOOGLE_ANALYTICS_MEASUREMENT_ID,
} from "@/lib/consent";

describe("Google Consent Mode v2", () => {
	it("sets the four v2 consent defaults before gtag.js, reading the stored choice only for analytics", () => {
		const script = buildConsentDefaultScript();

		expect(script).toContain("window.dataLayer");
		expect(script).toContain(CONSENT_STORAGE_KEY);
		expect(script).toContain("gtag('consent', 'default'");
		expect(script).toContain("'ad_storage': 'denied'");
		expect(script).toContain("'ad_user_data': 'denied'");
		expect(script).toContain("'ad_personalization': 'denied'");
		expect(script).toContain(
			"'analytics_storage': storedConsent === 'granted' ? 'granted' : 'denied'",
		);
		expect(GOOGLE_ANALYTICS_MEASUREMENT_ID).toBe("G-X33ZHKR5M8");
	});

	it("keeps advertising consent denied while updating analytics storage", () => {
		expect(buildConsentUpdate("granted")).toEqual({
			ad_storage: "denied",
			ad_user_data: "denied",
			ad_personalization: "denied",
			analytics_storage: "granted",
		});
		expect(buildConsentUpdate("denied")).toEqual({
			ad_storage: "denied",
			ad_user_data: "denied",
			ad_personalization: "denied",
			analytics_storage: "denied",
		});
	});
});
