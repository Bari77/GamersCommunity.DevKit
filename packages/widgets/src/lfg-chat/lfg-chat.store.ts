import { computed, inject, Injectable, signal } from "@angular/core";
import { GameMembershipStore, PlatformSession } from "@gamerscommunity-dev/gc-sdk";
import { ConductReason } from "@gamerscommunity-dev/gc-ui";
import { firstValueFrom } from "rxjs";
import { LfgAdCreateRequestDto } from "./lfg-ad-create-request.dto";
import { LfgAd } from "./lfg-ad.model";
import { LFG_ADS_PAGE_SIZE, LfgAdsService } from "./lfg-ads.service";
import { LfgChatMessage } from "./lfg-chat-message.model";
import { LfgChatPosterOption } from "./lfg-chat-poster-option.model";
import { LfgChatComposerState } from "./lfg-chat.component";
import { LfgRealtimeHandler } from "./lfg-realtime-handler";
import { LFG_CONNECT_TIMEOUT_MS, LfgRealtimeService } from "./lfg-realtime.service";

const POST_COOLDOWN_MS = 3 * 60 * 1000;
const COOLDOWN = "COOLDOWN";
const MESSAGE_GONE = "LFG_AD_NOT_FOUND";

/** Codes of the chat rules, which the shell explains by itself. */
const RULE_PREFIX = "MESSAGE_";

/** The Gateway answers every refusal of a game with the same status: only the code tells them apart. */
function errorCode(err: unknown): string | undefined {
    return (err as { error?: { Code?: string } })?.error?.Code;
}

/**
 * State of one public chat: its ads, live updates, cooldown, deletions and reports.
 *
 * A game extends it with its services and with what belongs to it: the kind reserved to groups
 * (guilds, teams…), the groups the visitor may post for, and how an ad is drawn.
 */
@Injectable()
export abstract class LfgChatStore<
    TAd extends LfgAd = LfgAd,
    TCreate extends LfgAdCreateRequestDto = LfgAdCreateRequestDto,
> {
    public readonly messages = computed(() => this.$messages());

    /** The same messages, ready for `gc-lfg-chat`. */
    public readonly viewMessages = computed((): LfgChatMessage[] => {
        const sessionPublicId = this.session()?.publicId;
        const playerPublicId = this.playerPublicId();
        return this.$messages().map((ad) => ({
            publicId: ad.publicId,
            body: ad.body,
            creationDate: ad.creationDate,
            handleLabel: ad.handleLabel(),
            initial: ad.initial(),
            isMine: ad.isMine(sessionPublicId, playerPublicId),
            isDeleted: ad.isDeleted,
            isReported: this.isReported(ad.publicId),
            ...this.present(ad),
        }));
    });

    public readonly loading = computed(() => this.$loading());
    /**
     * The thread shows placeholders until both its messages and the hub have answered. When the hub is
     * unavailable, messages that are late as well stop being waited for.
     */
    public readonly waiting = computed(() => {
        const status = this.realtime.status();
        return status === "connecting" || (this.$loading() && !(this.$overdue() && status === "offline"));
    });
    public readonly loadingOlder = computed(() => this.$loadingOlder());
    public readonly hasMore = computed(() => this.$hasMore());
    public readonly posting = computed(() => this.$posting());
    /** Why the last message was refused, unless the cooldown or the chat rules say it already. */
    public readonly publishError = computed(() => this.$publishError());
    public readonly cooldownUntil = computed(() => this.$cooldownUntil());
    public readonly cooldownSeconds = computed(() => this.$cooldownSeconds());

    public readonly session = computed(() => this.membership.session());
    public readonly playerPublicId = computed(() => this.membership.playerPublicId());
    /** Moderators may delete any message, even without a player sheet. */
    public readonly canDelete = computed(() => this.membership.isModerator());
    /** Any account may report, even without a player sheet. */
    public readonly canReport = computed(() => this.membership.isAuthenticated());
    /** A refused message, handed back to its author. */
    public readonly draft = computed(() => this.$draft());
    public readonly isMuted = computed(() => this.session()?.activeMute != null);

    /** Posting an ad ties it to a player sheet, so a visitor without one may only read. */
    public readonly canPost = computed(() => this.membership.isAuthenticated() && this.membership.hasSheet());

    /** Logged in but sheet-less: the composer is replaced by an invitation to create it. */
    public readonly needsSheet = computed(() => this.membership.needsSheet());

    /** Groups the player may post for. Only loaded on the group thread. */
    public readonly posters = computed(() => this.$posters());

    /** Public id of the group the next ad is published for. Always null on the player thread. */
    public readonly postingAs = computed(() => this.$postingAs());

    public readonly canSend = computed(
        () =>
            this.canPost() &&
            !this.isMuted() &&
            !this.$posting() &&
            // The group thread stays disabled until the emitting group is picked.
            (!this.isGroupThread() || this.$postingAs() !== null) &&
            Date.now() >= this.$cooldownUntil(),
    );

    /** The player leads no group, so the composer of the group thread can never be unlocked. */
    public readonly hasNoPoster = computed(
        () => this.isGroupThread() && this.canPost() && this.$posters().length === 0,
    );

    public readonly composerState = computed((): LfgChatComposerState => {
        if (this.$loading()) {
            return "hidden";
        }
        if (this.isMuted()) {
            return "muted";
        }
        if (this.hasNoPoster()) {
            return "noPoster";
        }
        if (this.canPost() && this.$cooldownSeconds() > 0) {
            return "cooldown";
        }
        if (this.canSend()) {
            return "ready";
        }
        if (this.canPost() && this.isGroupThread()) {
            return "pickPoster";
        }
        if (this.needsSheet()) {
            return "needsSheet";
        }
        return this.canPost() ? "hidden" : "login";
    });

    protected readonly membership = inject(GameMembershipStore);

    private realtimeHandler: LfgRealtimeHandler<TAd> | null = null;

    /** Messages deleted while this page is open, and whether their author did it. */
    private readonly takenOff = new Map<string, boolean>();
    private cooldownTimer: ReturnType<typeof setInterval> | null = null;
    private readonly $kind = signal("");
    private readonly $messages = signal<TAd[]>([]);
    private readonly $loading = signal(true);
    private readonly $overdue = signal(false);
    private readonly $loadingOlder = signal(false);
    private readonly $hasMore = signal(true);
    private readonly $posting = signal(false);
    private readonly $publishError = signal<string | null>(null);
    private readonly $draft = signal("");
    private readonly $reported = signal<ReadonlySet<string>>(new Set());
    private readonly $cooldownUntil = signal(0);
    private readonly $cooldownSeconds = signal(0);
    private readonly $posters = signal<LfgChatPosterOption[]>([]);
    private readonly $postingAs = signal<string | null>(null);

    protected abstract readonly ads: LfgAdsService<TAd, TCreate>;
    protected abstract readonly realtime: LfgRealtimeService<TAd>;
    /** Kind of the thread where groups post, not players. */
    protected abstract readonly groupKind: string;

    public async init(kind: string): Promise<void> {
        this.$kind.set(kind);
        this.$loading.set(true);
        this.$overdue.set(false);
        // The threads of a page share one hub, so each store keeps only what belongs to its kind.
        this.realtimeHandler = {
            created: (ad): void => {
                if (ad.kind === this.$kind()) {
                    this.append(ad);
                }
            },
            deleted: (publicId, byAuthor): void => this.takeOff(publicId, byAuthor),
        };
        void this.realtime.connect(this.realtimeHandler);
        const deadline = setTimeout(() => this.$overdue.set(true), LFG_CONNECT_TIMEOUT_MS);
        try {
            await this.loadSession();
            const page = await firstValueFrom(this.ads.listRecent(kind));
            // The hub may already have delivered messages published after this page was read.
            const listed = new Set(page.map((ad) => ad.publicId));
            this.$messages.update((live) =>
                this.withoutTakenOff([...page, ...live.filter((ad) => !listed.has(ad.publicId))]),
            );
            this.$hasMore.set(page.length >= LFG_ADS_PAGE_SIZE);
            this.syncCooldown(page);
            await this.onPageLoaded(page);
        } finally {
            clearTimeout(deadline);
            this.$loading.set(false);
        }
    }

    public async send(body: string): Promise<void> {
        const trimmed = body.trim();
        const session = this.session();
        if (!trimmed || !this.canSend() || !session) {
            return;
        }

        this.$posting.set(true);
        this.$draft.set("");
        this.$publishError.set(null);
        try {
            const ad = await firstValueFrom(this.ads.send(this.createRequest(trimmed, this.$postingAs(), session)));
            this.append(ad);
            this.startCooldown(Date.now() + POST_COOLDOWN_MS);
        } catch (err: unknown) {
            this.$draft.set(trimmed);
            const code = errorCode(err);
            if (code === COOLDOWN) {
                this.startCooldown(Date.now() + POST_COOLDOWN_MS);
            } else if (!code?.startsWith(RULE_PREFIX)) {
                this.$publishError.set(code ?? "UNKNOWN");
            }
            throw err;
        } finally {
            this.$posting.set(false);
        }
    }

    /** A refusal is shown by the shell, and the message then stays in the thread. */
    public async remove(publicId: string, reason?: ConductReason | null): Promise<void> {
        const target = this.$messages().find((ad) => ad.publicId === publicId);
        const byAuthor = target?.isMine(this.session()?.publicId, this.playerPublicId()) ?? false;
        try {
            await firstValueFrom(this.ads.remove(publicId, reason));
            this.takeOff(publicId, byAuthor);
        } catch (err: unknown) {
            this.dropIfGone(publicId, err);
        }
    }

    public isReported(publicId: string): boolean {
        return this.$reported().has(publicId);
    }

    /** The shell confirms a report, or shows why it failed. */
    public async report(publicId: string, reason?: ConductReason | null): Promise<void> {
        try {
            await firstValueFrom(this.ads.report(publicId, reason));
            this.$reported.update((current) => new Set(current).add(publicId));
        } catch (err: unknown) {
            this.dropIfGone(publicId, err);
        }
    }

    public async loadOlder(): Promise<boolean> {
        const current = this.$messages();
        if (!this.$hasMore() || this.$loadingOlder() || current.length === 0) {
            return false;
        }

        this.$loadingOlder.set(true);
        try {
            const page = await firstValueFrom(this.ads.listBefore(this.$kind(), current[0]));
            if (page.length === 0) {
                this.$hasMore.set(false);
                return false;
            }

            const known = new Set(current.map((ad) => ad.publicId));
            const older = page.filter((ad) => !known.has(ad.publicId));
            this.$messages.update((latest) => this.withoutTakenOff([...older, ...latest]));
            this.$hasMore.set(page.length >= LFG_ADS_PAGE_SIZE);
            await this.onPageLoaded(older);
            return older.length > 0;
        } finally {
            this.$loadingOlder.set(false);
        }
    }

    public destroy(): void {
        this.stopCooldownTicker();
        if (this.realtimeHandler) {
            void this.realtime.disconnect(this.realtimeHandler);
            this.realtimeHandler = null;
        }
    }

    public selectPoster(publicId: string): void {
        this.$postingAs.set(publicId);
    }

    /** Called before the first page is read, when the visitor is signed in. */
    protected onSession(_session: PlatformSession): void {}

    /** The placeholders stay until this resolves. */
    protected async onPageLoaded(_ads: TAd[]): Promise<void> {}

    /** An ad was sent from here, or announced by the hub. */
    protected onAdded(_ad: TAd): void {}

    private isGroupThread(): boolean {
        return this.$kind() === this.groupKind;
    }

    /** Reading the chat must never create anything, so the sheet is only looked up, never loaded. */
    private async loadSession(): Promise<void> {
        await this.membership.whenResolved();
        const session = this.session();
        if (!session) {
            this.setPosters([]);
            return;
        }

        this.onSession(session);

        if (!this.isGroupThread() || !this.canPost()) {
            return;
        }

        try {
            this.setPosters(await this.listPosters());
        } catch {
            this.setPosters([]);
        }
    }

    /**
     * A single group is pre-selected so nothing is asked of a player who only leads one. With
     * several, the composer waits for an explicit choice to avoid posting for the wrong one.
     */
    private setPosters(posters: LfgChatPosterOption[]): void {
        this.$posters.set(posters);
        this.$postingAs.set(posters.length === 1 ? posters[0].publicId : null);
    }

    /** A message withdrawn by its author disappears; one deleted by a moderator leaves a card. */
    private takeOff(publicId: string, byAuthor: boolean): void {
        this.takenOff.set(publicId, byAuthor);
        this.$messages.update((current) => this.withoutTakenOff(current));
    }

    /** Also covers a page read just before a deletion that the hub announced first. */
    private withoutTakenOff(ads: TAd[]): TAd[] {
        return ads
            .filter((ad) => this.takenOff.get(ad.publicId) !== true)
            .map((ad) => (this.takenOff.has(ad.publicId) ? ad.asDeleted() : ad));
    }

    /** Someone else took it off first, and this page missed it: nothing tells who. */
    private dropIfGone(publicId: string, err: unknown): void {
        if (errorCode(err) === MESSAGE_GONE) {
            this.takeOff(publicId, true);
        }
    }

    private append(ad: TAd): void {
        const current = this.$messages();
        if (current.some((item) => item.publicId === ad.publicId)) {
            return;
        }
        this.$messages.set([...current, ad]);
        if (ad.isMine(this.session()?.publicId, this.playerPublicId())) {
            this.syncCooldown([...current, ad]);
        }
        this.onAdded(ad);
    }

    private syncCooldown(ads: TAd[]): void {
        const playerPublicId = this.playerPublicId();
        if (!playerPublicId) {
            return;
        }

        const lastMine = ads.filter((ad) => ad.playerPublicId === playerPublicId).at(-1);
        if (!lastMine) {
            return;
        }

        const until = lastMine.creationDate.getTime() + POST_COOLDOWN_MS;
        if (until > Date.now()) {
            this.startCooldown(until);
        }
    }

    private startCooldown(until: number): void {
        this.$cooldownUntil.set(until);
        this.tickCooldown();
        if (this.cooldownTimer) {
            return;
        }
        this.cooldownTimer = setInterval(() => this.tickCooldown(), 1000);
    }

    private tickCooldown(): void {
        const remaining = Math.max(0, Math.ceil((this.$cooldownUntil() - Date.now()) / 1000));
        this.$cooldownSeconds.set(remaining);
        if (remaining === 0) {
            this.stopCooldownTicker();
        }
    }

    private stopCooldownTicker(): void {
        if (!this.cooldownTimer) {
            return;
        }
        clearInterval(this.cooldownTimer);
        this.cooldownTimer = null;
    }

    /** Groups the visitor may post for. */
    protected abstract listPosters(): Promise<LfgChatPosterOption[]>;

    protected abstract createRequest(body: string, posterPublicId: string | null, session: PlatformSession): TCreate;

    /** What the game decides of the look of an ad. */
    protected abstract present(
        ad: TAd,
    ): Pick<LfgChatMessage, "avatarUrl" | "senderLink"> & Partial<Pick<LfgChatMessage, "metaParts" | "context">>;
}
