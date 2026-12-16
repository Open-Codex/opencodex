import { describe, expect, it } from "vitest";

import { metadata as adminMetadata } from "../admin/layout";
import { metadata as dashboardMetadata } from "../dashboard/layout";

describe("private route metadata", () => {
	it("marks dashboard and admin as not indexable", () => {
		expect(dashboardMetadata.robots).toEqual({ index: false, follow: false });
		expect(adminMetadata.robots).toEqual({ index: false, follow: false });
	});
});
