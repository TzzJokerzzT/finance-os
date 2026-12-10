import { AuthShell } from "@/src/components/auth";

import { LoginForm } from "../features/auth/login/components/login-form";

export default function LoginView() {
	return (
		<AuthShell>
			<LoginForm />
		</AuthShell>
	);
}
