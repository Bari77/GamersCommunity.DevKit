import { computed, Signal, signal, WritableSignal } from "@angular/core";
import { firstValueFrom, Observable } from "rxjs";
import { ScopedSearchCriteria } from "./scoped-search-criteria.model";
import { SearchPageRequestDto } from "./search-page-request.dto";
import { SearchPage } from "./search-page.model";
import { SearchResult } from "./search-result.model";
import { SearchSource } from "./search-source";

/** First page of each type. Further pages stay on the dedicated tab. */
const PAGE_SIZE = 20;

/**
 * Search across several types of results, one tab per type.
 *
 * Each type keeps the cursor pagination of its own endpoint instead of being merged into a single
 * ranked list, which spares the whole stack a relevance score that has no meaning across types.
 *
 * A game extends it and declares one {@link source} per type.
 */
export abstract class ScopedSearchStore<TScope extends string, TCriteria extends ScopedSearchCriteria<TScope>> {
    public readonly loading = computed(() => this.$loading());
    public readonly loadingMore = computed(() => this.$loadingMore());

    /** Only meaningful on a single-type scope; the overview offers "see all" links instead. */
    public readonly hasMore = computed(() => this.$hasMore());

    public readonly criteria: Signal<TCriteria>;

    public readonly isEmpty = computed(() => [...this.sources.values()].every((source) => source.items().length === 0));

    private readonly sources = new Map<TScope, SearchSource<TCriteria>>();

    /**
     * Search token of the running request. Criteria changed while a page is in flight makes the
     * late answer obsolete, and applying it would show results for a term no longer on screen.
     */
    private token = 0;
    private readonly $loading = signal(true);
    private readonly $loadingMore = signal(false);
    private readonly $hasMore = signal(false);
    private readonly $criteria: WritableSignal<TCriteria>;

    protected constructor(emptyCriteria: TCriteria) {
        this.$criteria = signal(emptyCriteria);
        this.criteria = this.$criteria.asReadonly();
    }

    public async search(criteria: TCriteria): Promise<void> {
        const current = ++this.token;
        this.$criteria.set(criteria);
        this.$loading.set(true);

        try {
            const pages = await Promise.all(
                [...this.sources].map(async ([scope, source]) => ({
                    source,
                    page:
                        criteria.scope === "all" || criteria.scope === scope
                            ? await firstValueFrom(source.fetch(criteria, { take: PAGE_SIZE }))
                            : null,
                })),
            );

            if (current !== this.token) {
                return;
            }

            for (const { source, page } of pages) {
                source.items.set(page?.items ?? []);
            }
            this.$hasMore.set(criteria.scope !== "all" && pages.some(({ page }) => page?.hasMore === true));
        } finally {
            if (current === this.token) {
                this.$loading.set(false);
            }
        }
    }

    public async loadMore(): Promise<void> {
        const criteria = this.$criteria();
        if (criteria.scope === "all" || !this.$hasMore() || this.$loadingMore()) {
            return;
        }

        const source = this.sources.get(criteria.scope);
        const last = source?.items().at(-1);
        if (!source || !last) {
            return;
        }

        const token = this.token;
        this.$loadingMore.set(true);
        try {
            const page = await firstValueFrom(
                source.fetch(criteria, {
                    take: PAGE_SIZE,
                    beforeCreationDate: last.creationDate.toISOString(),
                    beforePublicId: last.publicId,
                }),
            );

            if (token !== this.token) {
                return;
            }

            const current = source.items();
            const known = new Set(current.map((item) => item.publicId));
            source.items.set([...current, ...page.items.filter((item) => !known.has(item.publicId))]);
            this.$hasMore.set(page.hasMore);
        } finally {
            this.$loadingMore.set(false);
        }
    }

    /** Declares a type of results and returns those on screen. Call it from a field initializer. */
    protected source<TItem extends SearchResult>(
        scope: TScope,
        fetch: (criteria: TCriteria, page: SearchPageRequestDto) => Observable<SearchPage<TItem>>,
    ): Signal<TItem[]> {
        const items = signal<TItem[]>([]);
        this.sources.set(scope, { items: items as unknown as WritableSignal<SearchResult[]>, fetch });
        return items.asReadonly();
    }
}
