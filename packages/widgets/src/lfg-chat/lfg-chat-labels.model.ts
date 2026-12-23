export interface LfgChatLabels {
    live: string;
    empty: string;
    loadingOlder: string;
    newMessages: string;
    composePlaceholder: string;
    posterPickerPlaceholder: string;
    muted: string;
    noPoster: string;
    pickPoster: string;
    cooldown: string;
    cooldownHint: string;
    login: string;
    loginHint: string;
    loginHref: string;
    /** Name of the menu of a message, for screen readers. */
    actions?: string;
    delete?: string;
    report?: string;
    /** Menu entry once the message is reported. */
    reported?: string;
    confirmDelete?: string;
    confirmReport?: string;
    confirm?: string;
    cancel?: string;
    /** Card shown in place of a deleted message. */
    deleted?: string;
}
