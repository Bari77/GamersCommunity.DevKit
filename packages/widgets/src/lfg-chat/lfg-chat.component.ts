import { DatePipe, NgTemplateOutlet } from "@angular/common";
import {
    afterRenderEffect,
    Component,
    computed,
    contentChild,
    ElementRef,
    input,
    output,
    signal,
    viewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { ConductDialogComponent, ConductReason, SkeletonComponent } from "@gamerscommunity-dev/gc-ui";
import { NbChatModule, NbIconModule, NbPopoverModule, NbSelectModule, NbTooltipModule } from "@nebular/theme";
import { LfgChatDecision } from "./lfg-chat-decision.model";
import { LfgChatMessage } from "./lfg-chat-message.model";
import { LfgChatPosterOption } from "./lfg-chat-poster-option.model";
import { LfgChatLabels } from "./lfg-chat-labels.model";
import { LfgChatLeadingDirective } from "./lfg-chat-leading.directive";
import { LfgChatMetaDirective } from "./lfg-chat-meta.directive";
import { toLfgChatRows } from "./lfg-chat-rows.util";

const NEAR_BOTTOM_PX = 48;
const NEAR_TOP_PX = 48;
export type LfgChatComposerState =
    "muted" | "noPoster" | "cooldown" | "ready" | "pickPoster" | "needsSheet" | "login" | "hidden";
type LfgChatAction = "delete" | "report";
export const DEFAULT_LFG_CHAT_LABELS: LfgChatLabels = {
    live: "Live",
    empty: "No messages yet. Say hello!",
    loadingOlder: "Loading older messages...",
    newMessages: "New messages",
    composePlaceholder: "Type a message...",
    posterPickerPlaceholder: "Post as...",
    muted: "You are muted and cannot post LFG messages.",
    noPoster: "Only officers can post here.",
    pickPoster: "Pick who you are posting for to enable the composer.",
    cooldown: "Please wait",
    cooldownHint: " before posting again.",
    login: "Log in",
    loginHint: " to join the global LFG chat.",
    loginHref: "/users/login",
    actions: "Actions",
    delete: "Delete",
    report: "Report",
    reported: "Reported",
    confirmDelete: "Delete?",
    confirmReport: "Report?",
    confirm: "Confirm",
    cancel: "Cancel",
    deleted: "Message deleted by a moderator",
};

/**
 * Shared LFG / recruitment chat shell: thread, stick-to-bottom, composer, poster picker.
 * Domain stores, realtime, and game-specific bubble chrome stay in the remote.
 */
@Component({
    standalone: true,
    selector: "gc-lfg-chat",
    imports: [
        ConductDialogComponent,
        DatePipe,
        FormsModule,
        NgTemplateOutlet,
        RouterLink,
        NbChatModule,
        NbIconModule,
        NbPopoverModule,
        NbSelectModule,
        NbTooltipModule,
        SkeletonComponent,
    ],
    templateUrl: "./lfg-chat.component.html",
    styleUrl: "./lfg-chat.component.scss",
})
export class LfgChatComponent {
    public readonly title = input.required<string>();
    public readonly messages = input.required<LfgChatMessage[]>();
    public readonly loading = input(false);
    public readonly loadingOlder = input(false);
    public readonly hasMore = input(false);
    public readonly isLive = input(false);
    public readonly offlineMessage = input<string | null>(null);
    public readonly offlineConnecting = input(false);
    public readonly composerState = input<LfgChatComposerState>("hidden");
    public readonly cooldownSeconds = input(0);
    public readonly showPosterPicker = input(false);
    public readonly posterOptions = input<LfgChatPosterOption[]>([]);
    public readonly selectedPosterId = input<string | null>(null);
    /** Adds Delete to the menu of every message, for moderators. */
    public readonly canDelete = input(false);
    /** Adds Delete to the menu of the messages of the visitor. */
    public readonly canDeleteOwn = input(false);
    /** Adds Report to the menu of the messages of the others. */
    public readonly canReport = input(false);
    /**
     * Asks for the broken rule before a report, and before a moderator deletes a message. The answers come through
     * {@link removeDecision} and {@link reportDecision} instead of {@link removeClick} and {@link reportClick}. Needs a game on Core 10.17.
     */
    public readonly askReason = input(false);
    /** Text put back in the composer, e.g. a message that was refused. */
    public readonly draft = input("");
    public readonly labels = input<Partial<LfgChatLabels>>({});

    public readonly send = output<string>();
    public readonly requestOlder = output<void>();
    public readonly selectPoster = output<string>();
    /** Emitted once the visitor has confirmed. */
    public readonly removeClick = output<LfgChatMessage>();
    /** Emitted once the visitor has confirmed. */
    public readonly reportClick = output<LfgChatMessage>();

    /** Only with {@link askReason}. */
    public readonly removeDecision = output<LfgChatDecision>();
    /** Only with {@link askReason}. */
    public readonly reportDecision = output<LfgChatDecision>();

    protected readonly messagePlaceholders = [0, 1, 2, 3];
    protected readonly stickToBottom = signal(true);
    protected readonly pendingBelowCount = signal(0);
    protected readonly rows = computed(() => toLfgChatRows(this.messages()));
    /** What the open menu asks to confirm; only one menu is open at a time. */
    protected readonly confirming = signal<LfgChatAction | null>(null);

    /** Message the dialog is about. */
    protected readonly asked = signal<{ message: LfgChatMessage; action: LfgChatAction } | null>(null);

    protected readonly leadingSlot = contentChild(LfgChatLeadingDirective);
    protected readonly metaSlot = contentChild(LfgChatMetaDirective);

    private readonly viewport = viewChild<ElementRef<HTMLElement>>("viewport");
    private lastTailPublicId: string | null = null;
    private loadingOlderGuard = false;
    private pendingOlderRestore: { height: number; top: number } | null = null;

    public constructor() {
        afterRenderEffect(() => {
            const messages = this.messages();
            const loading = this.loading();
            const loadingOlder = this.loadingOlder();
            const tailPublicId = messages.at(-1)?.publicId ?? null;

            if (this.pendingOlderRestore && !loadingOlder) {
                const restore = this.pendingOlderRestore;
                this.pendingOlderRestore = null;
                this.loadingOlderGuard = false;
                Promise.resolve().then(() => {
                    const next = this.viewport()?.nativeElement;
                    if (!next) {
                        return;
                    }
                    next.scrollTop = next.scrollHeight - restore.height + restore.top;
                });
            }

            if (loading || messages.length === 0) {
                return;
            }

            if (tailPublicId == null || tailPublicId === this.lastTailPublicId) {
                if (messages.length > 0 && this.lastTailPublicId == null) {
                    this.lastTailPublicId = tailPublicId;
                    this.scrollToBottom(false);
                }
                return;
            }

            const isInitialPin = this.lastTailPublicId == null;
            const tailWasRemoved =
                !isInitialPin && !messages.some((message) => message.publicId === this.lastTailPublicId);
            this.lastTailPublicId = tailPublicId;
            if (tailWasRemoved) {
                return;
            }

            if (this.stickToBottom()) {
                this.pendingBelowCount.set(0);
                this.scrollToBottom(!isInitialPin);
                return;
            }

            this.pendingBelowCount.update((count) => count + 1);
        });
    }

    protected get resolvedLabels(): LfgChatLabels {
        return { ...DEFAULT_LFG_CHAT_LABELS, ...this.labels() };
    }

    /** The dialog asks why, so the menu has nothing left to confirm. */
    protected opensDialog(message: LfgChatMessage, action: LfgChatAction): boolean {
        return this.askReason() && (action === "report" || !message.isMine);
    }

    protected openDialog(menu: { hide(): void }, message: LfgChatMessage, action: LfgChatAction): void {
        menu.hide();
        this.asked.set({ message, action });
    }

    protected ask(event: Event, action: LfgChatAction): void {
        // The menu closes on a click outside it, and the clicked item is about to leave it.
        event.stopPropagation();
        this.confirming.set(action);
    }

    protected confirm(message: LfgChatMessage, action: LfgChatAction): void {
        if (this.askReason()) {
            this.removeDecision.emit({ message, reason: null });
            return;
        }

        (action === "delete" ? this.removeClick : this.reportClick).emit(message);
    }

    protected decide(reason: ConductReason): void {
        const asked = this.asked();
        this.asked.set(null);
        if (asked) {
            (asked.action === "delete" ? this.removeDecision : this.reportDecision).emit({
                message: asked.message,
                reason,
            });
        }
    }

    protected onChatSend(event: { message: string; files: File[] }): void {
        const text = event.message.trim();
        if (!text || this.composerState() !== "ready") {
            return;
        }
        this.stickToBottom.set(true);
        this.pendingBelowCount.set(0);
        this.send.emit(text);
        this.scrollToBottom(true);
    }

    protected onViewportScroll(): void {
        const el = this.viewport()?.nativeElement;
        if (!el) {
            return;
        }

        const distanceBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        const nearBottom = distanceBottom <= NEAR_BOTTOM_PX;
        this.stickToBottom.set(nearBottom);
        if (nearBottom) {
            this.pendingBelowCount.set(0);
        }

        if (el.scrollTop <= NEAR_TOP_PX) {
            this.tryRequestOlder(el);
        }
    }

    protected jumpToLatest(): void {
        this.pendingBelowCount.set(0);
        this.stickToBottom.set(true);
        this.scrollToBottom(true);
    }

    private scrollToBottom(smooth: boolean): void {
        const el = this.viewport()?.nativeElement;
        if (!el) {
            return;
        }
        el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    }

    private tryRequestOlder(el: HTMLElement): void {
        if (this.loadingOlderGuard || this.loadingOlder() || !this.hasMore()) {
            return;
        }

        this.loadingOlderGuard = true;
        this.pendingOlderRestore = { height: el.scrollHeight, top: el.scrollTop };
        this.requestOlder.emit();
        Promise.resolve().then(() => {
            if (!this.loadingOlder()) {
                this.loadingOlderGuard = false;
                this.pendingOlderRestore = null;
            }
        });
    }
}
