import { fetchApi, ApiError } from "./client";
import type { Developer, FilterParams, PaginatedResult } from "../types";
import {
	ApiPaginatedResponse,
	ApiDeveloperFeatured,
	ApiDeveloperProfile,
	ApiDeveloperPublic,
	ApiDeveloperSummary,
	ApiDeveloperOwn,
	mapApiDeveloperToFrontend,
	seniorityToApi,
	statusToApi,
} from "./types";

export const DeveloperService = {
	async getAll(
		filters: FilterParams = {},
	): Promise<PaginatedResult<Developer>> {
		const params = new URLSearchParams();
		if (filters.page) params.set("page", String(filters.page));
		params.set("limit", String(filters.limit ?? 9));
		if (filters.stack) params.set("stack", filters.stack);
		if (filters.seniority)
			params.set("seniority", seniorityToApi(filters.seniority));
		if (filters.location) params.set("location", filters.location);
		if (filters.availability)
			params.set("status", statusToApi(filters.availability));
		if (filters.role) params.set("role", filters.role);
		if (filters.remote === "true") params.set("remoteOk", "true");
		const search = filters.search?.trim();
		if (search) params.set("search", search);

		const qs = params.toString();
		const raw: ApiPaginatedResponse = await fetchApi(
			`/developer${qs ? `?${qs}` : ""}`,
		);

		return {
			data: raw.data.map(mapApiDeveloperToFrontend),
			total: raw.meta.total,
			page: raw.meta.page,
			totalPages: raw.meta.lastPage,
		};
	},

	async getByUsername(
		username: string,
		options: RequestInit = {},
	): Promise<Developer | null> {
		try {
			const raw: ApiDeveloperPublic = await fetchApi(
				`/developer/${username}`,
				options,
			);
			return mapApiDeveloperToFrontend(raw);
		} catch (e) {
			if (e instanceof ApiError && e.status === 404) return null;
			throw e;
		}
	},

	async getFeatured(options: RequestInit = {}): Promise<Developer[]> {
		const raw: ApiDeveloperSummary[] = await fetchApi(
			"/developer/featured?limit=6",
			options,
		);
		return raw.map(mapApiDeveloperToFrontend);
	},

	async getMe(): Promise<ApiDeveloperProfile> {
		return fetchApi<ApiDeveloperProfile>("/developer/me");
	},

	async updateProfile(data: Record<string, unknown>): Promise<ApiDeveloperOwn> {
		return fetchApi<ApiDeveloperOwn>("/developer/me", {
			method: "PATCH",
			body: JSON.stringify(data),
		});
	},

	/** Admin-only: set the featured flag on a developer */
	async setFeatured(
		id: string,
		featured: boolean,
	): Promise<ApiDeveloperFeatured> {
		return fetchApi<ApiDeveloperFeatured>(`/developer/${id}/featured`, {
			method: "PATCH",
			body: JSON.stringify({ featured }),
		});
	},
};
