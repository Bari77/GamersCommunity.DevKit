import { DatePipe } from "@angular/common";
import { Component, computed, ElementRef, HostListener, inject, input, resource, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { GAME_MEMBERSHIP_CONFIG, PlatformGame, PlatformGamesService } from "@gamerscommunity-dev/gc-sdk";
import { firstValueFrom } from "rxjs";
import { PlayerHeroLabels } from "./player-hero-labels.model";
import { PlayerHeroPlayer } from "./player-hero-player.model";

export const DEFAULT_PLAYER_HERO_LABELS: PlayerHeroLabels = {
    kicker: "Player sheet",
    unknown: "Unknown player",
    memberSince: "Member since",
    profileHint: "Open the community profile",
    switchGame: "Switch to another game",
    unavailable: "Temporarily unavailable",
    gameName: "Game",
};

/**
 * Header of a player sheet: the game, a switch to the other games of the player, and who they are.
 *
 * Needs `provideGameRemoteKernel`, which tells which game is the current one.
 * `--gc-player-hero-glow` tints its left corner with the color of the game.
 */
@Component({
    standalone: true,
    selector: "gc-player-hero",
    imports: [DatePipe, RouterLink],
    templateUrl: "./player-hero.component.html",
    styleUrl: "./player-hero.component.scss",
})
export class PlayerHeroComponent {
    public readonly player = input.required<PlayerHeroPlayer>();
    public readonly labels = input<Partial<PlayerHeroLabels>>({});

    protected readonly text = computed<PlayerHeroLabels>(() => ({ ...DEFAULT_PLAYER_HERO_LABELS, ...this.labels() }));

    /** The identity snapshot arrives through a Platform event, which may lag a fresh sheet. */
    protected readonly handle = computed(() => this.player().handle || this.text().unknown);

    protected readonly games = resource({
        params: () => this.player().platformUserPublicId,
        loader: ({ params }) => firstValueFrom(this.platformGames.listForPlayer(params)).catch(() => []),
        defaultValue: [],
    });

    protected readonly currentGame = computed(() =>
        this.games.value().find((game) => game.url === this.membership.gameUrl),
    );
    protected readonly otherGames = computed(() =>
        this.games.value().filter((game) => game.url !== this.membership.gameUrl),
    );
    protected readonly canSwitch = computed(() => this.otherGames().length > 0);
    protected readonly menuOpen = signal(false);

    private readonly platformGames = inject(PlatformGamesService);
    private readonly membership = inject(GAME_MEMBERSHIP_CONFIG);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

    @HostListener("document:click", ["$event"])
    protected onDocumentClick(event: MouseEvent): void {
        if (!this.host.nativeElement.contains(event.target as Node)) {
            this.closeMenu();
        }
    }

    @HostListener("document:keydown.escape")
    protected onEscape(): void {
        this.closeMenu();
    }

    protected toggleMenu(): void {
        if (!this.canSwitch()) {
            return;
        }

        this.menuOpen.update((open) => !open);
    }

    protected closeMenu(): void {
        this.menuOpen.set(false);
    }

    protected gameLink(game: PlatformGame): string[] {
        return game.playerPublicId ? [game.url, "players", game.playerPublicId] : [game.url];
    }
}
