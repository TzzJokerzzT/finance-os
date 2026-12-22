export const getInitialFromName = (name?: string | null): string => {
	const parts = name?.trim().split(/\s+/) ?? [];

	const fistLetter = parts[0]?.[0] ?? "";
	const lastLetter =
		parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";

	return (fistLetter + lastLetter).toUpperCase();
};
