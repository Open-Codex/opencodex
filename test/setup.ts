import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Tests import `describe`/`it`/`expect` explicitly (no `globals: true`), which
// also removes the global `afterEach` that Testing Library relies on for its
// automatic cleanup. Unmount rendered trees explicitly between tests.
afterEach(() => {
	cleanup();
});
