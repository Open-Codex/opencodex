import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const script = path.join(root, "scripts/api-types.mjs");
const generated = path.join(root, "lib/api/openapi.gen.ts");
const tempDirs: string[] = [];

function tempDir(): string {
	const dir = mkdtempSync(path.join(tmpdir(), "api-types-"));
	tempDirs.push(dir);
	return dir;
}

function runCheck(openapiJson: string) {
	return spawnSync(process.execPath, [script, "--check"], {
		cwd: root,
		encoding: "utf8",
		env: { ...process.env, OPENAPI_JSON: openapiJson },
	});
}

afterEach(() => {
	for (const dir of tempDirs.splice(0))
		rmSync(dir, { recursive: true, force: true });
});

describe("api-types drift check", () => {
	it(
		"fails with guidance when the OpenAPI document is missing",
		() => {
			const out = runCheck(path.join(tempDir(), "missing.json"));
			expect(out.status).toBe(1);
			expect(out.stderr).toContain("OpenAPI document not found at");
			expect(out.stderr).toContain("pnpm build && pnpm openapi:export");
		},
		15_000,
	);

	it(
		"reports drift without modifying the generated file",
		() => {
			const before = readFileSync(generated, "utf8");
			const doc = path.join(tempDir(), "openapi.json");
			writeFileSync(
				doc,
				JSON.stringify({
					openapi: "3.0.0",
					info: { title: "x", version: "1" },
					paths: {},
				}),
			);
			const out = runCheck(doc);
			expect(out.status).toBe(1);
			expect(out.stderr).toContain("API types are out of date");
			expect(readFileSync(generated, "utf8")).toBe(before);
		},
		15_000,
	);

	it("rejects unknown flags without modifying the generated file", () => {
		const before = readFileSync(generated, "utf8");
		const out = spawnSync(process.execPath, [script, "--chek"], {
			cwd: root,
			encoding: "utf8",
		});
		expect(out.status).toBe(1);
		expect(out.stderr).toContain("Unknown option(s): --chek");
		expect(readFileSync(generated, "utf8")).toBe(before);
	});
});
