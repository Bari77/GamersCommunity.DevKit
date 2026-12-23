import { LfgChatMessage } from "./lfg-chat-message.model";
import { LfgChatRow } from "./lfg-chat-row.model";

/** Folds each run of deleted messages into one line, so that a clean-up does not flood the thread. */
export function toLfgChatRows(messages: LfgChatMessage[]): LfgChatRow[] {
    const rows: LfgChatRow[] = [];
    for (const message of messages) {
        const previous = rows.at(-1);
        if (message.isDeleted && previous && previous.deletedCount > 0) {
            previous.deletedCount++;
        } else {
            rows.push({ message, deletedCount: message.isDeleted ? 1 : 0 });
        }
    }
    return rows;
}
