import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Revalidate every 24h so new profiles appear without a full rebuild
export const revalidate = 86400;

interface SitemapDeveloper {
	username: string;
	featured: boolean;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const now = new Date();

	// Works in both dev and production
	const apiUrl = process.env.API_URL ?? "http://localhost:5000/api/v1";

	const staticPages: MetadataRoute.Sitemap = [
		{
			url: SITE_URL,
			lastModified: now,
			changeFrequency: "daily",
			priority: 1,
		},
		{
			url: `${SITE_URL}/explore`,
			lastModified: now,
			changeFrequency: "hourly",
			priority: 0.9,
		},
		{
			url: `${SITE_URL}/about`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.6,
		},
		{
			url: `${SITE_URL}/faq`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.5,
		},
		{
			url: `${SITE_URL}/contact`,
			lastModified: now,
			changeFrequency: "yearly",
			priority: 0.4,
		},
		{
			url: `${SITE_URL}/privacy`,
			lastModified: now,
			changeFrequency: "yearly",
			priority: 0.3,
		},
	];

	const profiles = new Map<string, SitemapDeveloper>();

	try {
		let page = 1;
		const limit = 50; // Backend restricts
		let hasMore = true;

		const safeApiUrl = apiUrl.includes("localhost")
			? apiUrl.replace("localhost", "127.0.0.1")
			: apiUrl;

		while (hasMore) {
			const res = await fetch(
				`${safeApiUrl}/developer?page=${page}&limit=${limit}`,
				{
					next: { revalidate: 86400 },
				},
			);

			if (!res.ok) {
				console.error(`[sitemap] API error: ${res.status} ${res.statusText}`);
				break;
			}

			const json: {
				data: SitemapDeveloper[];
				meta: { lastPage: number };
			} = await res.json();

			for (const dev of json.data) {
				profiles.set(dev.username, dev);
			}

			hasMore = page < json.meta.lastPage;
			page++;
		}
	} catch (err) {
		console.error("[sitemap] Failed to fetch developer profiles:", err);
	}

	const profilePages: MetadataRoute.Sitemap = [...profiles.values()].map(
		(dev) => ({
			url: `${SITE_URL}/p/${dev.username}`,
			lastModified: now,
			changeFrequency: dev.featured ? "daily" : "monthly",
			priority: dev.featured ? 0.9 : 0.6,
		}),
	);

	return [...staticPages, ...profilePages];
}
