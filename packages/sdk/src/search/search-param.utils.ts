/** Reads the numbers of a search page from its address and its fields. */
export class SearchParamUtils {
    public static number(value: string | null): number | null {
        if (value === null || value.trim() === "") {
            return null;
        }

        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }

    /** For minimums (level, members…), where zero means no filter. A number field gives a number. */
    public static positive(value: number | string | null): number | null {
        const parsed = typeof value === "number" ? value : SearchParamUtils.number(value);
        return parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }
}
