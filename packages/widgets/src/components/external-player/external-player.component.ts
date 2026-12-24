import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from "@angular/core";
import { DomSanitizer } from "@angular/platform-browser";
import { embedProvider } from "../../media";
import { EmbedConsentService } from "./embed-consent.service";
import { EMBED_LABELS } from "./embed-labels.token";

/**
 * Player of another site. Nothing is requested from that site before the visitor asks for the video, or chose to
 * always load its videos.
 */
@Component({
    selector: "gc-external-player",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: "./external-player.component.html",
    styleUrl: "./external-player.component.scss",
})
export class ExternalPlayerComponent {
    /** Address built by `videoEmbedUrl` or `twitchPlayerUrl`; any other site is refused. */
    public readonly url = input.required<string>();

    public readonly title = input("");

    protected readonly provider = computed(() => embedProvider(this.url()));
    /** Asked again for the next video. */
    protected readonly started = linkedSignal({ source: this.url, computation: () => false });
    protected readonly always = computed(() => {
        const provider = this.provider();
        return provider !== null && this.consent.allowed().has(provider.name);
    });
    protected readonly frameUrl = computed(() =>
        this.provider() && (this.started() || this.always())
            ? this.sanitizer.bypassSecurityTrustResourceUrl(this.url())
            : null,
    );
    protected readonly copy = computed(() => {
        const name = this.provider()?.name ?? "";
        const fill = (text: string): string => text.replaceAll("{provider}", name);
        return {
            heading: fill(this.labels.heading),
            notice: fill(this.labels.notice),
            policy: fill(this.labels.policy),
            play: fill(this.labels.play),
            always: fill(this.labels.always),
            askAgain: fill(this.labels.askAgain),
        };
    });

    private readonly consent = inject(EmbedConsentService);
    private readonly labels = inject(EMBED_LABELS);
    private readonly sanitizer = inject(DomSanitizer);

    protected play(always: boolean): void {
        const provider = this.provider();
        if (provider && always) {
            this.consent.set(provider.name, true);
        }

        this.started.set(true);
    }

    protected askAgain(): void {
        const provider = this.provider();
        if (provider) {
            this.consent.set(provider.name, false);
        }

        this.started.set(false);
    }
}
