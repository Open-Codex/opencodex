export const GITHUB_CALLBACK_ERROR_MESSAGES: Record<string, string> = {
	not_linked:
		"This GitHub account is not linked to an OpenCodex account. Sign in with your email and password, then connect GitHub from your dashboard.",
	access_denied: "GitHub authorization was cancelled.",
	invalid_state:
		"The GitHub sign-in session expired or is invalid. Please try again.",
	oauth_not_configured: "GitHub sign-in is not available right now.",
	oauth_failed: "We couldn't complete GitHub sign-in. Please try again.",
};

export const GITHUB_LINK_ERROR_MESSAGES: Record<string, string> = {
	access_denied: "GitHub authorization was cancelled.",
	invalid_state:
		"The GitHub connection session expired. Please try again.",
	github_taken:
		"That GitHub account is already linked to another OpenCodex account.",
	already_linked:
		"Your account already has a different GitHub account linked. Unlink it first.",
	oauth_not_configured: "GitHub connection is not available right now.",
	oauth_failed: "We couldn't connect your GitHub account. Please try again.",
};

const GENERIC_CALLBACK_ERROR =
	"We couldn't complete GitHub sign-in. Please try again.";
const GENERIC_LINK_ERROR =
	"We couldn't connect your GitHub account. Please try again.";

function lookupMessage(
	messages: Record<string, string>,
	key: string | null | undefined,
): string | null {
	if (!key) return null;
	return Object.prototype.hasOwnProperty.call(messages, key)
		? messages[key]
		: null;
}

export function githubCallbackErrorMessage(
	error: string | null | undefined,
): string {
	if (!error) return GENERIC_CALLBACK_ERROR;
	return (
		lookupMessage(GITHUB_CALLBACK_ERROR_MESSAGES, error) ??
		GENERIC_CALLBACK_ERROR
	);
}

export function parseGithubCallbackParams(
	hash: string,
	search: string,
): { code: string | null; error: string | null } {
	const hashParams = new URLSearchParams(
		hash.startsWith("#") ? hash.slice(1) : hash,
	);
	const searchParams = new URLSearchParams(
		search.startsWith("?") ? search.slice(1) : search,
	);

	return {
		code: hashParams.get("code"),
		error: searchParams.get("error"),
	};
}

export function githubLinkFeedback(
	search: string,
): { type: "success" | "error"; message: string } | null {
	const params = new URLSearchParams(
		search.startsWith("?") ? search.slice(1) : search,
	);
	const status = params.get("github");

	if (status === "linked") {
		return { type: "success", message: "GitHub account connected." };
	}

	if (status === "error") {
		const reason = params.get("reason") ?? "";
		return {
			type: "error",
			message:
				lookupMessage(GITHUB_LINK_ERROR_MESSAGES, reason) ??
				GENERIC_LINK_ERROR,
		};
	}

	return null;
}

export function navigateToExternalUrl(url: string): void {
	if (typeof window !== "undefined") {
		window.location.assign(url);
	}
}
