import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { renderWithProviders } from "@/src/test/render";

import { PeriodProvider, usePeriod } from "./period-context";

const nav = vi.hoisted(() => ({
	pathname: "/dashboard/analitica",
	search: "mode=YEAR_OVER_YEAR&preset=TODAY",
	replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	usePathname: () => nav.pathname,
	useRouter: () => ({ replace: nav.replace }),
	useSearchParams: () => new URLSearchParams(nav.search),
}));

function Probe() {
	const { selection, setSelection } = usePeriod();

	return (
		<div>
			<output aria-label="Periodo actual">
				{selection.preset}
				{selection.from ? ` ${selection.from}..${selection.to}` : ""}
			</output>
			<button
				type="button"
				onClick={() =>
					setSelection({
						preset: "CUSTOM",
						from: "2025-01-01",
						to: "2025-01-31",
					})
				}
			>
				Rango
			</button>
		</div>
	);
}

beforeEach(() => {
	nav.replace.mockReset();
	nav.pathname = "/dashboard/analitica";
	nav.search = "mode=YEAR_OVER_YEAR&preset=TODAY";
});

describe("PeriodProvider (S1)", () => {
	test("lee el periodo desde la URL", () => {
		renderWithProviders(
			<PeriodProvider>
				<Probe />
			</PeriodProvider>,
		);

		expect(screen.getByLabelText("Periodo actual")).toHaveTextContent("TODAY");
	});

	test("escribe el periodo en la URL conservando otros parámetros", async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<PeriodProvider>
				<Probe />
			</PeriodProvider>,
		);

		await user.click(screen.getByRole("button", { name: "Rango" }));

		await waitFor(() =>
			expect(nav.replace).toHaveBeenCalledWith(
				"/dashboard/analitica?mode=YEAR_OVER_YEAR&preset=CUSTOM&from=2025-01-01&to=2025-01-31",
				{ scroll: false },
			),
		);
	});
});
