import type { ContactMessageInput } from "@/lib/api/contact.service";

const EMAILJS_ENDPOINT = "https://api.emailjs.com/api/v1.0/email/send";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITS = { name: 100, email: 254, subject: 200, message: 2000 };
const SEND_ERROR =
	"Unable to send your message right now. Please try again later.";

function parseContactMessage(
	input: unknown,
): { data: ContactMessageInput } | { error: string } {
	if (!input || typeof input !== "object") {
		return { error: "Invalid request body." };
	}

	const { name, email, subject, message } = input as Record<string, unknown>;
	if (
		typeof name !== "string" ||
		typeof email !== "string" ||
		typeof subject !== "string" ||
		typeof message !== "string"
	) {
		return { error: "Name, email, subject and message are required." };
	}

	const data = {
		name: name.trim(),
		email: email.trim(),
		subject: subject.trim(),
		message: message.trim(),
	};
	if (!data.name) return { error: "Name is required." };
	if (data.name.length > LIMITS.name) return { error: "Name is too long." };
	if (!data.email || !EMAIL_PATTERN.test(data.email)) {
		return { error: "A valid email address is required." };
	}
	if (data.email.length > LIMITS.email) return { error: "Email is too long." };
	if (!data.subject) return { error: "Subject is required." };
	if (data.subject.length > LIMITS.subject) {
		return { error: "Subject is too long." };
	}
	if (!data.message) return { error: "Message is required." };
	if (data.message.length > LIMITS.message) {
		return { error: "Message is too long." };
	}

	return { data };
}

export async function POST(request: Request): Promise<Response> {
	let payload: unknown;
	try {
		payload = await request.json();
	} catch {
		return Response.json({ error: "Invalid request body." }, { status: 400 });
	}

	const parsed = parseContactMessage(payload);
	if ("error" in parsed) {
		return Response.json({ error: parsed.error }, { status: 400 });
	}

	const serviceId = process.env.PUBLIC_EMAILJS_SERVICE_ID;
	const templateId = process.env.PUBLIC_EMAILJS_TEMPLATE_ID;
	const publicKey = process.env.PUBLIC_EMAILJS_PUBLIC_KEY;
	const privateKey = process.env.EMAILJS_PRIVATE_KEY;
	if (!serviceId || !templateId || !publicKey) {
		console.error("Contact form is missing EmailJS environment variables.");
		return Response.json({ error: SEND_ERROR }, { status: 500 });
	}

	try {
		const response = await fetch(EMAILJS_ENDPOINT, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				service_id: serviceId,
				template_id: templateId,
				user_id: publicKey,
				...(privateKey ? { accessToken: privateKey } : {}),
				template_params: parsed.data,
			}),
			cache: "no-store",
		});
		if (!response.ok) {
			const detail = await response.text().catch(() => "");
			console.error(
				`EmailJS request failed with status ${response.status}${detail ? `: ${detail}` : ""}.`,
			);
			return Response.json({ error: SEND_ERROR }, { status: 502 });
		}
	} catch (error) {
		console.error("EmailJS request failed:", error);
		return Response.json({ error: SEND_ERROR }, { status: 502 });
	}

	return Response.json({ ok: true });
}
