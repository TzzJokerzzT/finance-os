import { useState } from "react";
import Link from "next/link";
import { Button } from "@heroui/react";

export const RegisterForm = () => {
	const [show, setShow] = useState(false);
	return (
		<div className="flex flex-col gap-4">
			<Button>Click</Button>
			<Button onClick={() => setShow(!show)}>Toggle</Button>
			<Button>
				<Link href="/login" className="text-blue-500 hover:underline">
					Go to Login
				</Link>
			</Button>
		</div>
	);
};
