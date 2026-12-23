import { LfgChatMessage } from "./lfg-chat-message.model";

/** One line of the thread: a message, or a run of deleted ones. */
export interface LfgChatRow {
    message: LfgChatMessage;
    /** How many deleted messages the line stands for; 0 for a readable message. */
    deletedCount: number;
}
