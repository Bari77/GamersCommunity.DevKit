/** Criteria every search page has. Each game adds its own filters. */
export interface ScopedSearchCriteria<TScope extends string> {
    query: string;
    /** "all" searches every type at once and shows their first page only. */
    scope: TScope | "all";
}
