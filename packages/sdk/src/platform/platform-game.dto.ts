export interface PlatformGameDto {
    id: number;
    title: string;
    urlValue: string;
    /** Absolute, at the root of the game's front. */
    logoUrl: string;
    front: { url: string };
}
