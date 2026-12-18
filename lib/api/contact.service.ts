export interface ContactMessageInput {
	name: string;
	email: string;
	subject: string;
	message: string;
}

const FALLBACK_ERROR =
	"Unable to send your message right now. Please try again later.";

export async function sendContactMessage(
	input: ContactMessageInput,
): Promise<void> {
	let response: Response;
	try {
		response = await fetch("/api/contact", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(input),
		});
	} catch {
		throw new Error(FALLBACK_ERROR);
	}

	if (!response.ok) {
		const body = (await response.json().catch(() => null)) as {
			error?: unknown;
		} | null;
		throw new Error(
			typeof body?.error === "string" ? body.error : FALLBACK_ERROR,
		);
	}
}
