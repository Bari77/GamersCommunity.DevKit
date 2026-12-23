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
    delete?: string;
    report?: string;
    /** Tooltip once the message is reported. */
    reported?: string;
    confirmDelete?: string;
    confirmReport?: string;
    confirm?: string;
    cancel?: string;
    /** Card shown in place of a deleted message. */
    deleted?: string;
}
