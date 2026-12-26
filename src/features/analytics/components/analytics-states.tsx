"use client";

import { Badge, Button, Panel } from "@/src/components/ui";

export function AnalyticsLoading({ message }: { message: string }) {
	return (
		<Panel as="section">
			<output className="block text-body text-text-2">{message}</output>
		</Panel>
	);
}

export function AnalyticsError({
	message,
	onRetry,
}: {
	message: string;
	onRetry: () => void;
}) {
	return (
		<Panel
			as="section"
			className="flex flex-col items-center gap-s-3 text-center"
		>
			<Badge tone="danger">Error</Badge>
			<p className="text-body text-text-2">{message}</p>
			<Button type="button" tone="secondary" onClick={onRetry}>
				Reintentar
			</Button>
		</Panel>
	);
}

export function AnalyticsEmpty({ message }: { message: string }) {
	return (
		<Panel as="section" className="text-center">
			<p className="text-body text-text-2">{message}</p>
		</Panel>
	);
}
