/** Rules of conduct of the site, in the order of its terms. Same codes as `ConductRules` of the Core. */
export const CONDUCT_RULES = [
    "harassment",
    "hate",
    "sexual",
    "privacy",
    "spam",
    "cheating",
    "rights",
    "illegal",
] as const;

export type ConductRule = (typeof CONDUCT_RULES)[number];
