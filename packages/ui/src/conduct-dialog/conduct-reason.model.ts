import { ConductRule } from "./conduct-rule.model";

/** What a reporter or a moderator says about a content. */
export interface ConductReason {
    rule: ConductRule;
    /** May be empty for a report. */
    text: string;
}
