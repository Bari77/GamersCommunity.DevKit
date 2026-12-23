import { WritableSignal } from "@angular/core";
import { Observable } from "rxjs";
import { SearchPageRequestDto } from "./search-page-request.dto";
import { SearchPage } from "./search-page.model";
import { SearchResult } from "./search-result.model";

/** One type of results of a search page: what is on screen, and where the next page comes from. */
export interface SearchSource<TCriteria> {
    items: WritableSignal<SearchResult[]>;
    fetch: (criteria: TCriteria, page: SearchPageRequestDto) => Observable<SearchPage<SearchResult>>;
}
