export const CONSENT_STORAGE_KEY = "oct_consent";
export const GOOGLE_ANALYTICS_MEASUREMENT_ID = "G-X33ZHKR5M8";

export type ConsentChoice = "granted" | "denied";

export interface GoogleConsentState {
	ad_storage: "denied";
	ad_user_data: "denied";
	ad_personalization: "denied";
	analytics_storage: ConsentChoice;
}

declare global {
	interface Window {
		dataLayer?: unknown[];
		gtag?: (...args: unknown[]) => void;
	}
}

export function buildConsentDefaultScript(): string {
	return `
		window.dataLayer = window.dataLayer || [];
		window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
		var storedConsent = null;
		try {
			storedConsent = window.localStorage.getItem(${JSON.stringify(CONSENT_STORAGE_KEY)});
		} catch (error) {}
		window.gtag('consent', 'default', {
			'ad_storage': 'denied',
			'ad_user_data': 'denied',
			'ad_personalization': 'denied',
			'analytics_storage': storedConsent === 'granted' ? 'granted' : 'denied'
		});
	`;
}

export function buildConsentUpdate(choice: ConsentChoice): GoogleConsentState {
	return {
		ad_storage: "denied",
		ad_user_data: "denied",
		ad_personalization: "denied",
		analytics_storage: choice,
	};
}

export function applyGtagConsent(choice: ConsentChoice): void {
	if (typeof window === "undefined") return;
	window.gtag?.("consent", "update", buildConsentUpdate(choice));
}

export function clearAnalyticsCookies(): void {
	if (typeof document === "undefined" || typeof window === "undefined") return;

	const names = document.cookie
		.split(";")
		.map((cookie) => cookie.trim().split("=")[0])
		.filter((name) => name === "_ga" || name.startsWith("_ga_"));
	if (names.length === 0) return;

	const hostname = window.location.hostname;
	const domains = new Set(["", hostname, `.${hostname}`]);
	const parts = hostname.split(".");
	if (parts.length > 2) {
		const parent = parts.slice(-2).join(".");
		domains.add(parent);
		domains.add(`.${parent}`);
	}

	for (const name of names) {
		for (const domain of domains) {
			const domainAttribute = domain ? `; domain=${domain}` : "";
			try {
				document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=/${domainAttribute}`;
			} catch {
				// Ignore domain variants the browser refuses to set.
			}
		}
	}
}
