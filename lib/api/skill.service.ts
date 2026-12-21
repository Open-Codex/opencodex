import { fetchApi } from "./client";
import type { ApiMessageResponse, ApiSkill, ApiSkillUpdate } from "./types";

export type SkillCategory =
	| "LANGUAGE"
	| "FRAMEWORK"
	| "TOOL"
	| "DATABASE"
	| "CLOUD";

export interface CreateSkillPayload {
	name: string;
	category: SkillCategory;
}

export const SkillService = {
	async getAll(): Promise<ApiSkill[]> {
		return fetchApi("/skill");
	},

	/** Admin-only: create a new skill in the catalogue */
	async create(data: CreateSkillPayload): Promise<ApiSkill> {
		return fetchApi("/skill", {
			method: "POST",
			body: JSON.stringify(data),
		});
	},

	/** Admin-only: update a skill name and/or category */
	async update(id: string, data: ApiSkillUpdate): Promise<ApiSkill> {
		return fetchApi(`/skill/${id}`, {
			method: "PATCH",
			body: JSON.stringify(data),
		});
	},

	/** Admin-only: delete a skill and its profile assignments */
	async remove(id: string): Promise<ApiMessageResponse> {
		return fetchApi(`/skill/${id}`, { method: "DELETE" });
	},

	/** Assign skills to the authenticated developer */
	async assignToMe(skillNames: string[]): Promise<void> {
		return fetchApi("/skill/me", {
			method: "POST",
			body: JSON.stringify({ skills: skillNames }),
		});
	},
};
