import { NgTemplateOutlet } from "@angular/common";
import {
    Component,
    computed,
    contentChild,
    effect,
    inject,
    input,
    linkedSignal,
    resource,
    signal,
    untracked,
} from "@angular/core";
import { GameMembershipStore } from "@gamerscommunity-dev/gc-sdk";
import { SkeletonComponent } from "@gamerscommunity-dev/gc-ui";
import { firstValueFrom } from "rxjs";
import { WidgetCatalog } from "../catalog";
import { PlayerHeroComponent } from "../player-hero/player-hero.component";
import { WidgetDefRegistry } from "../widget-def.registry";
import { WidgetPageVisibilityOption } from "../widget-nav/widget-page-visibility-option.model";
import { WidgetWorkspace } from "../widget-workspace";
import { SHARED_WIDGET_DEF_REGISTRY, WidgetWorkspaceComponent } from "../widget-workspace/widget-workspace.component";
import { parseWorkspace, serializeWorkspace } from "../workspace";
import { bindWorkspacePageQuery } from "../workspace-page-query";
import { PlayerSheetApi } from "./player-sheet-api";
import { PlayerSheetLabels } from "./player-sheet-labels.model";
import { PlayerSheetRecord } from "./player-sheet-record.model";
import { PlayerSheetWidgetsContext } from "./player-sheet-widgets-context";
import { PlayerSheetWidgetsDirective } from "./player-sheet-widgets.directive";

export const DEFAULT_PLAYER_SHEET_LABELS: PlayerSheetLabels = {
    hero: {},
    notFound: "Player sheet not found.",
    layoutSaveFailed: "Your layout could not be saved. Please try again.",
    fieldSaveFailed: "Your change could not be saved. Please try again.",
    pages: "Profile pages",
    pageVisibility: "Who can see this page",
    addPage: "New page",
    removePage: "Delete page",
    moveUp: "Move up",
    moveDown: "Move down",
    emptyPage: "This page has no widget yet.",
    newPageTitle: "New page",
    addWidget: "Add a widget",
    removeWidget: "Remove widget",
    widgetSettings: "Configure this widget",
    widgetTitle: "Widget title",
    widgetTitleHint: "Leave empty to drop the header.",
    editData: "Edit data",
    edit: "Edit",
    cancel: "Cancel",
    save: "Save",
    done: "Done",
    hint: "Drag a widget by its header to move it, or grab its bottom-right corner to resize it.",
};

/**
 * Sheet of a player: hero, pages of widgets, and their edition by the owner.
 *
 * The game brings its api, its catalog, its labels and, in a `gcPlayerSheetWidgets` template,
 * the widgets themselves. Its colors come from `--gc-player-hero-glow`, `--gc-widget-accent` and
 * `--gc-widget-editing-border`.
 */
@Component({
    standalone: true,
    selector: "gc-player-sheet",
    imports: [NgTemplateOutlet, PlayerHeroComponent, SkeletonComponent, WidgetWorkspaceComponent],
    // The widgets are declared in the page of the game, out of reach of the registry of the workspace.
    providers: [WidgetDefRegistry, { provide: SHARED_WIDGET_DEF_REGISTRY, useExisting: WidgetDefRegistry }],
    templateUrl: "./player-sheet.component.html",
    styleUrl: "./player-sheet.component.scss",
})
export class PlayerSheetComponent<TSheet extends PlayerSheetRecord, TPatch extends { layoutJson?: string | null }> {
    public readonly publicId = input.required<string>();
    public readonly api = input.required<PlayerSheetApi<TSheet, TPatch>>();
    public readonly catalog = input.required<WidgetCatalog>();
    /** Workspace of a player who has not arranged theirs. */
    public readonly defaultLayout = input.required<WidgetWorkspace>();
    public readonly columns = input(12);
    public readonly rowHeight = input(90);
    public readonly pageVisibilityOptions = input<WidgetPageVisibilityOption[]>([]);
    public readonly labels = input<Partial<PlayerSheetLabels>>({});

    protected readonly text = computed<PlayerSheetLabels>(() => ({ ...DEFAULT_PLAYER_SHEET_LABELS, ...this.labels() }));
    protected readonly widgets = contentChild<PlayerSheetWidgetsDirective<TSheet, TPatch>>(PlayerSheetWidgetsDirective);

    protected readonly sheet = resource({
        params: () => this.publicId(),
        loader: ({ params }) => firstValueFrom(this.api().getByPublicId(params)),
    });

    /**
     * Reading the value of a failed resource throws, which would leave the page on its skeleton.
     * A sheet already on screen stays there when reading it again fails.
     */
    protected readonly player = linkedSignal<{ publicId: string; sheet?: TSheet }, TSheet | undefined>({
        source: () => ({
            publicId: this.publicId(),
            sheet: this.sheet.hasValue() ? this.sheet.value() : undefined,
        }),
        computation: (source, previous) =>
            source.sheet ?? (previous?.source.publicId === source.publicId ? previous.value : undefined),
    });

    protected readonly isOwner = computed(() => {
        const player = this.player();
        const session = this.membership.session();
        return !!player && !!session && player.platformUserPublicId === session.publicId;
    });

    protected readonly editing = signal(false);
    protected readonly activePageId = bindWorkspacePageQuery();
    protected readonly saving = signal(false);
    protected readonly saveFailed = signal(false);
    protected readonly savingField = signal(false);
    protected readonly fieldSaveFailed = signal(false);

    protected readonly workspace = computed(
        () =>
            this.savedWorkspace() ??
            parseWorkspace(
                this.layoutJson(),
                this.defaultLayout(),
                this.columns(),
                this.catalog().map((entry) => entry.type),
            ),
    );

    protected readonly widgetsContext = computed<PlayerSheetWidgetsContext<TSheet, TPatch> | null>(() => {
        const player = this.player();
        return player
            ? {
                  $implicit: player,
                  isOwner: this.isOwner(),
                  editing: this.editing(),
                  savingField: this.savingField(),
                  saveField: this.saveField,
                  reload: this.reload,
              }
            : null;
    });

    /** Apart from the sheet, so that reading it again does not rebuild an unchanged workspace. */
    private readonly layoutJson = computed(() => this.player()?.layoutJson ?? null);
    private readonly savedWorkspace = signal<WidgetWorkspace | null>(null);

    private readonly membership = inject(GameMembershipStore);

    public constructor() {
        effect(() => {
            this.publicId();
            untracked(() => {
                this.savedWorkspace.set(null);
                this.editing.set(false);
                this.saveFailed.set(false);
            });
        });
    }

    protected async onSave(workspace: WidgetWorkspace): Promise<void> {
        const player = this.player();
        if (!player) {
            return;
        }

        this.saving.set(true);
        this.saveFailed.set(false);
        try {
            const patch = { layoutJson: serializeWorkspace(workspace) } as TPatch;
            await firstValueFrom(this.api().update(player.publicId, patch));
            this.savedWorkspace.set(workspace);
            this.editing.set(false);
        } catch {
            this.saveFailed.set(true);
        } finally {
            this.saving.set(false);
        }
    }

    private readonly reload = (): void => {
        this.sheet.reload();
    };

    /** Widgets save one field at a time, so the sheet is reloaded to show the stored value. */
    private readonly saveField = async (patch: TPatch): Promise<void> => {
        const player = this.player();
        if (!player) {
            return;
        }

        this.savingField.set(true);
        this.fieldSaveFailed.set(false);
        try {
            await firstValueFrom(this.api().update(player.publicId, patch));
            this.sheet.reload();
        } catch {
            this.fieldSaveFailed.set(true);
        } finally {
            this.savingField.set(false);
        }
    };
}
