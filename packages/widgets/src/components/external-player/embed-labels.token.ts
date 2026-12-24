import { InjectionToken } from "@angular/core";
import { EmbedLabels } from "./embed-labels.model";

export const DEFAULT_EMBED_LABELS: EmbedLabels = {
    heading: "{provider} video",
    notice: "Playing it sends your IP address to {provider}, which may set trackers.",
    policy: "Its rules",
    play: "Play the video",
    always: "Always load {provider} on this device",
    askAgain: "Ask again before loading {provider}",
};

/** A remote provides its translations once, in its routes. */
export const EMBED_LABELS = new InjectionToken<EmbedLabels>("EMBED_LABELS", {
    factory: (): EmbedLabels => DEFAULT_EMBED_LABELS,
});
