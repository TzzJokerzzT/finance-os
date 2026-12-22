import {
	AppShell,
	RouteGuard,
	SessionIdleDialog,
} from "@/src/components/layout";

/** Layout de la app principal: header y sidebar para todas las features. */
export default function DashboardLayout({
	children,
}: LayoutProps<"/dashboard">) {
	return (
		<RouteGuard>
			<AppShell>{children}</AppShell>
			<SessionIdleDialog />
		</RouteGuard>
	);
}
