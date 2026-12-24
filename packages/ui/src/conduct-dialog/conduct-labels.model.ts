import { ConductDialogCopy } from "./conduct-dialog-copy.model";
import { ConductRule } from "./conduct-rule.model";

export interface ConductLabels {
    rules: Record<ConductRule, string>;
    report: ConductDialogCopy;
    removal: ConductDialogCopy;
    cancel: string;
}
