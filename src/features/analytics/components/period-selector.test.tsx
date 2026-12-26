import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { PeriodProvider } from "../period/period-context";
import { PeriodSelector } from "./period-selector";

const nav = vi.hoisted(() => ({
	pathname: "/dashboard",
	search: "",
	replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	usePathname: () => nav.pathname,
	useRouter: () => ({ replace: nav.replace }),
	useSearchParams: () => new URLSearchParams(nav.search),
}));

function renderSelector() {
	return renderWithProviders(
		<PeriodProvider>
			<PeriodSelector />
		</PeriodProvider>,
	);
}

beforeEach(() => {
	nav.replace.mockReset();
	nav.pathname = "/dashboard";
	nav.search = "";
});

describe("PeriodSelector (KAN-175)", () => {
	test("cambia a un preset y lo refleja en la URL", async () => {
		const user = userEvent.setup();
		renderSelector();

		await user.click(screen.getByRole("button", { name: /Este mes/ }));
		await user.click(await screen.findByRole("option", { name: "Año actual" }));

		await waitFor(() =>
			expect(nav.replace).toHaveBeenCalledWith(
				"/dashboard?preset=CURRENT_YEAR",
				{ scroll: false },
			),
		);
	});

	test("rango personalizado pide fechas y las guarda cuando son válidas", async () => {
		const user = userEvent.setup();
		renderSelector();

		await user.click(screen.getByRole("button", { name: /Este mes/ }));
		await user.click(
			await screen.findByRole("option", { name: "Rango personalizado" }),
		);

		const from = screen.getByLabelText("Desde");
		const to = screen.getByLabelText("Hasta");
		fireEvent.change(from, { target: { value: "2025-02-01" } });
		expect(nav.replace).not.toHaveBeenCalled();

		fireEvent.change(to, { target: { value: "2025-01-01" } });
		expect(
			await screen.findByText(
				"La fecha inicial debe ser anterior o igual a la final.",
			),
		).toBeVisible();
		expect(nav.replace).not.toHaveBeenCalled();

		fireEvent.change(to, { target: { value: "2025-03-01" } });

		await waitFor(() =>
			expect(nav.replace).toHaveBeenCalledWith(
				"/dashboard?preset=CUSTOM&from=2025-02-01&to=2025-03-01",
				{ scroll: false },
			),
		);
	});

	test("sin PeriodProvider usa estado local sin fallar", async () => {
		const user = userEvent.setup();
		renderWithProviders(<PeriodSelector />);

		await user.click(screen.getByRole("button", { name: /Este mes/ }));
		await user.click(await screen.findByRole("option", { name: "Año actual" }));

		expect(screen.getByRole("button", { name: /Año actual/ })).toBeVisible();
	});
});
