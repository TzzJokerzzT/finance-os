"use client";

import { useState } from "react";

import { Select, TextField } from "@/src/components/ui";

import { useOptionalPeriod } from "../period/period-context";
import { isValidIsoDate } from "../period/period-params";
import {
	DEFAULT_PERIOD_PRESET,
	PERIOD_SELECT_OPTIONS,
	type PeriodPreset,
	type PeriodSelection,
} from "../period/period-types";

const PRESET_IDS = new Set<string>(
	PERIOD_SELECT_OPTIONS.map((option) => option.id),
);

/**
 * Selector de periodo global (KAN-175): presets del contrato y rango
 * personalizado con fechas. Escribe la selección en la URL a través de
 * `usePeriod`.
 */
export function PeriodSelector({ className }: { className?: string }) {
	const context = useOptionalPeriod();
	const [localSelection, setLocalSelection] = useState<PeriodSelection>({
		preset: DEFAULT_PERIOD_PRESET,
	});
	const selection = context?.selection ?? localSelection;
	const setSelection = context?.setSelection ?? setLocalSelection;
	const [draftPreset, setDraftPreset] = useState<PeriodPreset | null>(null);
	const [draftFrom, setDraftFrom] = useState(selection.from ?? "");
	const [draftTo, setDraftTo] = useState(selection.to ?? "");
	const activePreset = draftPreset ?? selection.preset;
	const isCustom = activePreset === "CUSTOM";
	const rangeError =
		isCustom && draftFrom && draftTo && draftFrom > draftTo
			? "La fecha inicial debe ser anterior o igual a la final."
			: undefined;

	const handlePresetChange = (value: string | number | null) => {
		if (typeof value !== "string" || !PRESET_IDS.has(value)) {
			return;
		}

		const preset = value as PeriodPreset;
		if (preset === "CUSTOM") {
			setDraftPreset("CUSTOM");
			return;
		}

		setDraftPreset(null);
		setSelection({ preset });
	};

	const handleRangeChange = (nextFrom: string, nextTo: string) => {
		setDraftFrom(nextFrom);
		setDraftTo(nextTo);

		if (
			isValidIsoDate(nextFrom) &&
			isValidIsoDate(nextTo) &&
			nextFrom <= nextTo
		) {
			setSelection({ preset: "CUSTOM", from: nextFrom, to: nextTo });
		}
	};

	return (
		<div className={`flex flex-wrap items-center gap-s-2 ${className ?? ""}`}>
			<Select
				aria-label="Periodo"
				value={activePreset}
				options={PERIOD_SELECT_OPTIONS}
				onValueChange={handlePresetChange}
			/>
			{isCustom ? (
				<>
					<TextField
						label="Desde"
						name="period-from"
						type="date"
						value={draftFrom}
						onChange={(value) => handleRangeChange(value, draftTo)}
					/>
					<TextField
						label="Hasta"
						name="period-to"
						type="date"
						value={draftTo}
						onChange={(value) => handleRangeChange(draftFrom, value)}
						error={rangeError}
					/>
				</>
			) : null}
		</div>
	);
}
