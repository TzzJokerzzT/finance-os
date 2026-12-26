import {
	AppShell,
	RouteGuard,
	SessionIdleDialog,
} from "@/src/components/layout";
import { PeriodProvider } from "@/src/features/analytics/period/period-context";

/** Layout de la app principal: header y sidebar para todas las features. */
export default function DashboardLayout({
	children,
}: LayoutProps<"/dashboard">) {
	return (
		<RouteGuard>
			<PeriodProvider>
				<AppShell>{children}</AppShell>
			</PeriodProvider>
			<SessionIdleDialog />
		</RouteGuard>
	);
}
