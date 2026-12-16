"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

import {
	applyGtagConsent,
	clearAnalyticsCookies,
	CONSENT_STORAGE_KEY,
	type ConsentChoice,
} from "@/lib/consent";

type ConsentSnapshot = ConsentChoice | "unset" | "loading";

const listeners = new Set<() => void>();
let bannerOpen = false;

function readStoredChoice(): ConsentChoice | null {
	try {
		const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
		return value === "granted" || value === "denied" ? value : null;
	} catch {
		return null;
	}
}

function getClientSnapshot(): ConsentSnapshot {
	return readStoredChoice() ?? "unset";
}

function getServerSnapshot(): ConsentSnapshot {
	return "loading";
}

function subscribe(callback: () => void) {
	listeners.add(callback);
	const onStorage = (event: StorageEvent) => {
		if (event.key === CONSENT_STORAGE_KEY) callback();
	};
	window.addEventListener("storage", onStorage);
	return () => {
		listeners.delete(callback);
		window.removeEventListener("storage", onStorage);
	};
}

function notify() {
	for (const listener of listeners) listener();
}

function getBannerOpenSnapshot() {
	return bannerOpen;
}

function getBannerOpenServerSnapshot() {
	return false;
}

function useConsentChoice() {
	return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

function useBannerOpen() {
	return useSyncExternalStore(
		subscribe,
		getBannerOpenSnapshot,
		getBannerOpenServerSnapshot,
	);
}

function choose(choice: ConsentChoice) {
	try {
		window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
	} catch {
		// Storage may be blocked; still send the choice to gtag.
	}
	applyGtagConsent(choice);
	if (choice === "denied") clearAnalyticsCookies();
	bannerOpen = false;
	notify();
}

function openBanner() {
	bannerOpen = true;
	notify();
}

export function ConsentBanner() {
	const choice = useConsentChoice();
	const reopened = useBannerOpen();

	useEffect(() => {
		const onStorage = (event: StorageEvent) => {
			if (
				event.key !== CONSENT_STORAGE_KEY ||
				(event.newValue !== "granted" && event.newValue !== "denied")
			) {
				return;
			}
			applyGtagConsent(event.newValue);
			if (event.newValue === "denied") clearAnalyticsCookies();
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, []);

	if (choice === "loading") return null;
	if (choice !== "unset" && !reopened) return null;

	return (
		<div
			role="dialog"
			aria-modal="false"
			aria-labelledby="cookie-consent-title"
			style={{
				position: "fixed",
				left: 16,
				right: 16,
				bottom: 16,
				zIndex: 100,
				display: "flex",
				justifyContent: "center",
			}}
		>
			<div
				style={{
					width: "100%",
					maxWidth: 960,
					background: "var(--bg-surface)",
					border: "1px solid var(--border-strong)",
					borderRadius: "var(--radius-lg)",
					boxShadow: "var(--shadow-lg)",
					padding: "16px 20px",
					display: "flex",
					flexWrap: "wrap",
					alignItems: "center",
					gap: 16,
				}}
			>
				<div style={{ flex: "1 1 360px" }}>
					<p
						id="cookie-consent-title"
						style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}
					>
						Cookie consent
					</p>
					<p
						style={{
							fontSize: 13,
							color: "var(--text-secondary)",
							lineHeight: 1.5,
						}}
					>
						We use Google Analytics cookies to understand how the site is
						used. Analytics cookies are off until you accept. You can change
						your choice at any time via Cookie settings in the footer. See our{" "}
						<Link
							href="/privacy"
							style={{
								color: "var(--brand-primary)",
								textDecoration: "underline",
							}}
						>
							Privacy Policy
						</Link>
						.
					</p>
				</div>
				<div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
					<button
						type="button"
						className="btn btn-ghost btn-sm"
						onClick={() => choose("denied")}
					>
						Reject analytics
					</button>
					<button
						type="button"
						className="btn btn-primary btn-sm"
						onClick={() => choose("granted")}
					>
						Accept analytics
					</button>
				</div>
			</div>
		</div>
	);
}

export function CookieSettingsButton() {
	return (
		<button
			type="button"
			onClick={openBanner}
			style={{
				fontSize: 14,
				color: "var(--text-secondary)",
				background: "transparent",
				border: "none",
				padding: 0,
				cursor: "pointer",
				fontFamily: "inherit",
				textAlign: "left",
			}}
		>
			Cookie settings
		</button>
	);
}
