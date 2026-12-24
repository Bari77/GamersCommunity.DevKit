import { Injectable, Signal, signal } from "@angular/core";

const STORAGE_KEY = "gc.embeds.always";

function readAllowed(): ReadonlySet<string> {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
        return new Set(Array.isArray(stored) ? stored.filter((item) => typeof item === "string") : []);
    } catch {
        return new Set();
    }
}

/** Sites the visitor chose to always load videos from, on this device only. */
@Injectable({ providedIn: "root" })
export class EmbedConsentService {
    public readonly allowed: Signal<ReadonlySet<string>>;

    private readonly $allowed = signal<ReadonlySet<string>>(readAllowed());

    public constructor() {
        this.allowed = this.$allowed.asReadonly();
    }

    public set(provider: string, always: boolean): void {
        const next = new Set(this.$allowed());
        if (always) {
            next.add(provider);
        } else {
            next.delete(provider);
        }

        this.$allowed.set(next);
        try {
            if (next.size > 0) {
                localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
            } else {
                localStorage.removeItem(STORAGE_KEY);
            }
        } catch {
            // Storage is off: the choice lasts as long as the page.
        }
    }
}
