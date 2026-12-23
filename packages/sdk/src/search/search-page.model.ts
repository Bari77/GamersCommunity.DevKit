/** One page of results, newest first. */
export interface SearchPage<TItem> {
    items: TItem[];
    hasMore: boolean;
}
