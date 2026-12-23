const STAFF_CODES = ["admin", "moderator"];

/**
 * Tells whether the visitor moderates a game: staff of the site, or of that game.
 * Only decides what to show. The game's microservice checks the role again on every call.
 */
export function moderatesGame(
    session: { siteRoles?: string[]; gameRoles?: { gameUrlValue: string; code: string }[] } | null,
    gameUrl: string,
): boolean {
    const isStaff = (code: string): boolean => STAFF_CODES.includes(code.toLowerCase());

    return (
        (session?.siteRoles ?? []).some(isStaff) ||
        (session?.gameRoles ?? []).some((role) => role.gameUrlValue === gameUrl && isStaff(role.code))
    );
}
