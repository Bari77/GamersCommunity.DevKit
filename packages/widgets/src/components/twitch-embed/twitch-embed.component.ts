import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { twitchChannel, twitchPlayerUrl } from "../../media";
import { ExternalPlayerComponent } from "../external-player/external-player.component";

@Component({
    selector: "gc-twitch-embed",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ExternalPlayerComponent],
    templateUrl: "./twitch-embed.component.html",
    styleUrl: "./twitch-embed.component.scss",
})
export class TwitchEmbedComponent {
    /** Channel name or any twitch.tv URL. */
    public readonly channel = input("");

    public readonly emptyLabel = input("Add a Twitch channel to display the player.");

    protected readonly playerUrl = computed<string | null>(() => {
        const name = twitchChannel(this.channel());
        return name ? twitchPlayerUrl(name) : null;
    });
}
