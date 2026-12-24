import { InjectionToken } from "@angular/core";
import { ConductLabels } from "./conduct-labels.model";

export const DEFAULT_CONDUCT_LABELS: ConductLabels = {
    rules: {
        harassment: "Insults, threats or harassment",
        hate: "Hateful or discriminatory content",
        sexual: "Sexual content or danger for a minor",
        privacy: "Private information",
        spam: "Spam, scam or advertising",
        cheating: "Cheating or account selling",
        rights: "Stolen content or identity",
        illegal: "Other illegal content",
    },
    report: {
        heading: "Report",
        ruleLegend: "What is the problem?",
        textLabel: "Details",
        textHint:
            "By sending this, you confirm in good faith that it is accurate. The reported person is not told who you are.",
        submit: "Send the report",
    },
    removal: {
        heading: "Delete this content",
        ruleLegend: "Broken rule",
        textLabel: "Explanation for the author",
        textHint: "The author will read it. Do not name the person who reported the content.",
        submit: "Delete and tell the author",
    },
    cancel: "Cancel",
};

/** Texts of `gc-conduct-dialog`. A remote provides its translations once, in its routes. */
export const CONDUCT_LABELS = new InjectionToken<ConductLabels>("CONDUCT_LABELS", {
    factory: (): ConductLabels => DEFAULT_CONDUCT_LABELS,
});
