import { PlaygroundNavLink } from "./playground-nav-link.model";

export interface PlaygroundContextBarState {
    hasTrail: boolean;
    nav: PlaygroundNavLink[];
    search: PlaygroundNavLink | null;
}
