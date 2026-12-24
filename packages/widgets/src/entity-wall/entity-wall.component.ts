import { DatePipe, NgTemplateOutlet } from "@angular/common";
import { Component, computed, contentChild, input, output, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import {
    ConductDialogComponent,
    ConductReason,
    RichContentComponent,
    SkeletonComponent,
    SkeletonTextComponent,
    stripRichHtmlPlainText,
} from "@gamerscommunity-dev/gc-ui";
import { NbButtonModule, NbCardModule } from "@nebular/theme";
import { EntityWallPost } from "./entity-wall-post.model";
import { EntityWallRemoval } from "./entity-wall-removal.model";
import { EntityWallLabels } from "./entity-wall-labels.model";
import { EntityWallEditDirective } from "./entity-wall-edit.directive";
import { EntityWallExtrasDirective } from "./entity-wall-extras.directive";

export const DEFAULT_ENTITY_WALL_LABELS: EntityWallLabels = {
    title: "Wall",
    queue: "Awaiting review",
    queueEmpty: "Nothing waiting for a decision.",
    empty: "The wall is empty for now.",
    queued: "Sent. Staff will review it shortly.",
    edit: "Edit",
    approve: "Approve",
    reject: "Reject",
    delete: "Delete",
    loadMore: "Load more",
};

@Component({
    standalone: true,
    selector: "gc-entity-wall",
    imports: [
        ConductDialogComponent,
        DatePipe,
        NgTemplateOutlet,
        RouterLink,
        NbButtonModule,
        NbCardModule,
        SkeletonComponent,
        SkeletonTextComponent,
        RichContentComponent,
    ],
    templateUrl: "./entity-wall.component.html",
    styleUrl: "./entity-wall.component.scss",
})
export class EntityWallComponent {
    public readonly posts = input.required<EntityWallPost[]>();
    public readonly pending = input<EntityWallPost[]>([]);
    public readonly canPublish = input(false);
    public readonly canModerate = input(false);
    /** Lets a site or game moderator delete any post, without opening the review queue to them. */
    public readonly canDeleteAny = input(false);
    public readonly playerPublicId = input<string | null>(null);
    public readonly loading = input(false);
    public readonly loadingPending = input(false);
    public readonly loadingMore = input(false);
    public readonly hasMore = input(false);
    public readonly posting = input(false);
    public readonly queuedNotice = input(false);
    public readonly labels = input<Partial<EntityWallLabels>>({});

    /**
     * Asks for the broken rule before someone deletes the post of another. The answer comes through
     * {@link removeDecision} instead of {@link removeClick}. Needs a game on Core 10.17.
     */
    public readonly askReason = input(false);

    public readonly loadMoreClick = output<void>();
    public readonly moderateClick = output<{ post: EntityWallPost; approve: boolean }>();
    public readonly removeClick = output<EntityWallPost>();
    /** Only with {@link askReason}. */
    public readonly removeDecision = output<EntityWallRemoval>();
    public readonly editStart = output<EntityWallPost>();

    protected readonly editingId = signal<string | null>(null);
    /** Post the dialog is about. */
    protected readonly asked = signal<EntityWallPost | null>(null);
    protected readonly askedText = computed(() => stripRichHtmlPlainText(this.asked()?.body ?? ""));
    protected readonly postPlaceholders = [0, 1, 2];

    protected readonly editSlot = contentChild(EntityWallEditDirective);
    protected readonly extrasSlot = contentChild(EntityWallExtrasDirective);

    protected get resolvedLabels(): EntityWallLabels {
        return { ...DEFAULT_ENTITY_WALL_LABELS, ...this.labels() };
    }

    protected get pendingCount(): number {
        return this.pending().length;
    }

    public clearEditing(): void {
        this.editingId.set(null);
    }

    protected startEdit(post: EntityWallPost): void {
        this.editingId.set(post.publicId);
        this.editStart.emit(post);
    }

    protected remove(post: EntityWallPost): void {
        if (!this.askReason()) {
            this.removeClick.emit(post);
        } else if (this.isAuthor(post)) {
            this.removeDecision.emit({ post, reason: null });
        } else {
            this.asked.set(post);
        }
    }

    protected decide(reason: ConductReason): void {
        const post = this.asked();
        this.asked.set(null);
        if (post) {
            this.removeDecision.emit({ post, reason });
        }
    }

    protected canDelete(post: EntityWallPost): boolean {
        return this.canModerate() || this.canDeleteAny() || this.isAuthor(post);
    }

    protected isAuthor(post: EntityWallPost): boolean {
        return post.isMine(this.playerPublicId());
    }
}
