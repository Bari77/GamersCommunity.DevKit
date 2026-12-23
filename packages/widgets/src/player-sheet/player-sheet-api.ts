import { Observable } from "rxjs";
import { PlayerSheetRecord } from "./player-sheet-record.model";

/** Reads and saves the sheets of a game; typically its `PlayersService`. */
export interface PlayerSheetApi<TSheet extends PlayerSheetRecord, TPatch extends { layoutJson?: string | null }> {
    getByPublicId(publicId: string): Observable<TSheet>;
    /** Saves only the fields present in the patch. */
    update(publicId: string, patch: TPatch): Observable<unknown>;
}
