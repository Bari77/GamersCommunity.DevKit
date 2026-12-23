/** What `gc-player-hero` shows of a player; the sheet model of every game satisfies it. */
export interface PlayerHeroPlayer {
    platformUserPublicId: string;
    /** Empty until the identity snapshot, which arrives through a Platform event, is there. */
    handle: string;
    avatarUrl: string | null;
    creationDate: Date;
}
