import { AuthShell } from "@/src/components/auth";

import { RegisterForm } from "../features/auth/register/components/register-form";

export default function RegisterView() {
	return (
		<AuthShell>
			<RegisterForm />
		</AuthShell>
	);
}
