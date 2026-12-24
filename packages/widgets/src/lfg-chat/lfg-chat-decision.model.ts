import { ConductReason } from "@gamerscommunity-dev/gc-ui";
import { LfgChatMessage } from "./lfg-chat-message.model";

/** A report or a removal the visitor confirmed. */
export interface LfgChatDecision {
    message: LfgChatMessage;
    /** Null when authors delete their own message. */
    reason: ConductReason | null;
}
