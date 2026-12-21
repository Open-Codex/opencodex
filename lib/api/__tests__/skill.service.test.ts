import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchApi } from "@/lib/api/client";
import { SkillService } from "@/lib/api/skill.service";

vi.mock("@/lib/api/client", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/api/client")>();
	return { ...actual, fetchApi: vi.fn() };
});

const fetchApiMock = vi.mocked(fetchApi);

describe("SkillService admin moderation", () => {
	beforeEach(() => {
		fetchApiMock.mockReset();
	});

	it("updates a skill with PATCH", async () => {
		const updated = { id: "skill-1", name: "go", category: "TOOL" };
		fetchApiMock.mockResolvedValue(updated);

		const result = await SkillService.update("skill-1", {
			name: "Go",
			category: "TOOL",
		});

		expect(fetchApiMock).toHaveBeenCalledWith("/skill/skill-1", {
			method: "PATCH",
			body: JSON.stringify({ name: "Go", category: "TOOL" }),
		});
		expect(result).toEqual(updated);
	});

	it("deletes a skill with DELETE", async () => {
		fetchApiMock.mockResolvedValue({ message: "Skill deleted" });

		const result = await SkillService.remove("skill-1");

		expect(fetchApiMock).toHaveBeenCalledWith("/skill/skill-1", {
			method: "DELETE",
		});
		expect(result).toEqual({ message: "Skill deleted" });
	});
});
