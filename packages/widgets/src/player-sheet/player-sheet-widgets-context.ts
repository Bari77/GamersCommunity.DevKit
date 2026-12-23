import { PlayerSheetRecord } from "./player-sheet-record.model";

/** Given to the `gcPlayerSheetWidgets` template, which declares the widgets of the game. */
export interface PlayerSheetWidgetsContext<TSheet extends PlayerSheetRecord, TPatch> {
    $implicit: TSheet;
    isOwner: boolean;
    /** The layout is being rearranged, a mode in which the fields are not edited. */
    editing: boolean;
    savingField: boolean;
    /** Saves the fields one widget touched, then reads the sheet again. */
    saveField: (patch: TPatch) => void;
    /** Reads the sheet again after a widget saved something by itself. */
    reload: () => void;
}
