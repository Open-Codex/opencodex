import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
	// Vite 8 resolves the `@/*` alias from tsconfig natively; no extra plugin.
	resolve: { tsconfigPaths: true },
	plugins: [react()],
	test: {
		// DOM-free suites opt back in per file with `// @vitest-environment jsdom`.
		environment: "node",
		// Vitest defaults this to `!process.env.CI`: a stray `.only` would silently
		// skip the rest of the suite on a local run. Fail on it everywhere.
		allowOnly: false,
		setupFiles: ["./test/setup.ts"],
		include: ["**/*.test.{ts,tsx}"],
		// `.next` and `coverage` are build artifacts: never treat them as sources.
		exclude: ["node_modules/**", ".next/**", "out/**", "build/**", "coverage/**"],
		coverage: {
			provider: "v8",
			reporter: ["text", "html"],
			exclude: ["**/*.test.{ts,tsx}", "test/**", "vitest.config.mts"],
		},
	},
});
