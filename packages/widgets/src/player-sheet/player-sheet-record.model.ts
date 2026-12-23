import { PlayerHeroPlayer } from "../player-hero/player-hero-player.model";

/** What `gc-player-sheet` reads of a sheet. Each game adds its own fields for its widgets. */
export interface PlayerSheetRecord extends PlayerHeroPlayer {
    publicId: string;
    /** Saved workspace, null while the player keeps the default one. */
    layoutJson: string | null;
}
