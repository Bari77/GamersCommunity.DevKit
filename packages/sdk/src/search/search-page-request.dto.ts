/** Paging fields shared by the search endpoints; the cursor is the last result already received. */
export interface SearchPageRequestDto {
    take: number;
    beforeCreationDate?: string;
    beforePublicId?: string;
}
