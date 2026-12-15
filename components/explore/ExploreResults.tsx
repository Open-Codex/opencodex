"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { DeveloperService } from "@/lib/api/developer.service";
import type { Developer, FilterParams, PaginatedResult } from "@/lib/types";
import { SkeletonCard } from "@/components/ui/SkeletonCard";
import { DeveloperGrid } from "./DeveloperGrid";

interface ExploreResultsProps {
	filters: FilterParams;
	query: Record<string, string>;
}

type LoadState =
	| { key: string; status: "loading" }
	| { key: string; status: "success"; result: PaginatedResult<Developer> }
	| { key: string; status: "error"; message: string };

function errorMessage(error: unknown): string {
	if (error instanceof ApiError && error.status === 429) {
		return "Too many requests. Please wait a moment and try again.";
	}
	return "Couldn't load developers. Please try again.";
}

function GridSkeleton() {
	return (
		<div role="status" aria-label="Loading developers" style={{ flex: 1 }}>
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
					gap: 16,
				}}
			>
				{Array.from({ length: 9 }).map((_, i) => (
					<SkeletonCard key={i} />
				))}
			</div>
		</div>
	);
}

export function ExploreResults({ filters, query }: ExploreResultsProps) {
	const [attempt, setAttempt] = useState(0);
	const [state, setState] = useState<LoadState>({ key: "", status: "loading" });
	const requestKey = `${JSON.stringify(filters)}#${attempt}`;

	useEffect(() => {
		let cancelled = false;

		DeveloperService.getAll(filters)
			.then((result) => {
				if (!cancelled) {
					setState({ key: requestKey, status: "success", result });
				}
			})
			.catch((error: unknown) => {
				if (!cancelled) {
					setState({
						key: requestKey,
						status: "error",
						message: errorMessage(error),
					});
				}
			});

		return () => {
			cancelled = true;
		};
	}, [filters, requestKey]);

	const current: LoadState =
		state.key === requestKey ? state : { key: requestKey, status: "loading" };

	if (current.status === "loading") return <GridSkeleton />;

	if (current.status === "error") {
		return (
			<div
				role="alert"
				style={{
					flex: 1,
					textAlign: "center",
					padding: "64px 24px",
					border: "1px dashed var(--border-base)",
					borderRadius: "var(--radius-lg)",
					background: "var(--bg-surface)",
				}}
			>
				<AlertCircle
					size={44}
					style={{
						color: "var(--status-unavailable)",
						margin: "0 auto 16px",
						display: "block",
					}}
				/>
				<h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
					Unable to load developers
				</h3>
				<p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 20 }}>
					{current.message}
				</p>
				<button
					type="button"
					className="btn btn-primary btn-sm"
					onClick={() => setAttempt((value) => value + 1)}
				>
					<RefreshCw size={14} /> Try again
				</button>
			</div>
		);
	}

	return (
		<DeveloperGrid
			developers={current.result.data}
			total={current.result.total}
			page={current.result.page}
			totalPages={current.result.totalPages}
			query={query}
		/>
	);
}
