/** Same shape as the `gameNav` and `gameSearch` route data read by the Platform shell. */
export interface PlaygroundNavLink {
    path: string;
    label: string;
    queryParams?: Record<string, string>;
    /** Path prefix that also lights this link, such as the sheet of a group under the list of groups. */
    activePrefix?: string;
}
