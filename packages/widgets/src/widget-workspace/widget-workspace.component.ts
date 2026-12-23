import { NgTemplateOutlet } from "@angular/common";
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    InjectionToken,
    input,
    model,
    output,
    signal,
    TemplateRef,
    untracked,
} from "@angular/core";
import { ModalComponent } from "@gamerscommunity-dev/gc-ui";
import { findCatalogEntry, WidgetCatalog } from "../catalog";
import { WidgetCatalogEntry } from "../widget-catalog-entry";
import { WidgetDefRegistry } from "../widget-def.registry";
import { WidgetTemplateContext } from "../widget-template";
import { WidgetEditBarComponent } from "../widget-edit-bar/widget-edit-bar.component";
import { WidgetGridComponent, WidgetPosition } from "../widget-grid/widget-grid.component";
import { WidgetNavComponent } from "../widget-nav/widget-nav.component";
import { WidgetPageVisibilityOption } from "../widget-nav/widget-page-visibility-option.model";
import { WidgetPageVisibilityChange } from "../widget-nav/widget-page-visibility-change.model";
import { WidgetPageRename } from "../widget-nav/widget-page-rename.model";
import { WidgetPageMove } from "../widget-nav/widget-page-move.model";
import { WidgetPickerComponent } from "../widget-picker/widget-picker.component";
import { WidgetSettingsComponent } from "../widget-settings/widget-settings.component";
import {
    addPage,
    addWidget,
    applyPositions,
    cloneWorkspace,
    findPage,
    movePage,
    normalizeWorkspace,
    removePage,
    removeWidget,
    renamePage,
    serializeWorkspace,
    setPageVisibility,
    updateWidgetSettings,
    WidgetInstance,
    WidgetSettings,
} from "../workspace";
import { WidgetWorkspace } from "../widget-workspace";
import { WidgetPage } from "../widget-page";

/**
 * Registry given by a component that wraps the workspace and receives the widget templates itself:
 * declared there, they would not find the registry of the workspace.
 */
export const SHARED_WIDGET_DEF_REGISTRY = new InjectionToken<WidgetDefRegistry>("SHARED_WIDGET_DEF_REGISTRY");

/**
 * Whole customisable profile: page rail, widget grid, catalog picker and settings.
 * Edits stay in a local draft until `save` is emitted, so a failed persist keeps
 * the owner in edit mode with their changes intact.
 */
@Component({
    selector: "gc-widget-workspace",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        ModalComponent,
        NgTemplateOutlet,
        WidgetEditBarComponent,
        WidgetGridComponent,
        WidgetNavComponent,
        WidgetPickerComponent,
        WidgetSettingsComponent,
    ],
    templateUrl: "./widget-workspace.component.html",
    styleUrl: "./widget-workspace.component.scss",
    providers: [
        {
            provide: WidgetDefRegistry,
            useFactory: (): WidgetDefRegistry =>
                inject(SHARED_WIDGET_DEF_REGISTRY, { optional: true }) ?? new WidgetDefRegistry(),
        },
    ],
})
export class WidgetWorkspaceComponent {
    /** Committed workspace. Never bind the value emitted by `save` back before it persists. */
    public readonly workspace = input.required<WidgetWorkspace>();

    public readonly catalog = input.required<WidgetCatalog>();

    public readonly canEdit = input(false);

    /**
     * Gear and pencil outside layout edit. When omitted, follows `canEdit` so a single owner
     * flag stays enough. A guild can pass officers here while keeping layout for the leader.
     */
    public readonly canConfigure = input<boolean | undefined>(undefined);

    /** Sample data mode for the standalone layout editor. */
    public readonly sampleData = input(false, { alias: "preview" });

    public readonly saving = input(false);

    public readonly columns = input(12);

    public readonly rowHeight = input(90);

    public readonly gap = input(12);

    public readonly navLabel = input("Profile pages");

    public readonly addPageLabel = input("New page");

    public readonly removePageLabel = input("Delete page");

    public readonly moveUpLabel = input("Move up");

    public readonly moveDownLabel = input("Move down");

    /**
     * Audiences the owner may pick for a page. The host names them and enforces them; left empty
     * the rail shows no picker at all.
     */
    public readonly pageVisibilityOptions = input<WidgetPageVisibilityOption[]>([]);

    public readonly pageVisibilityLabel = input("Who can see this page");

    public readonly addWidgetLabel = input("Add a widget");

    public readonly editLabel = input("Edit");

    public readonly cancelLabel = input("Cancel");

    public readonly saveLabel = input("Save");

    public readonly emptyPageLabel = input("This page has no widget yet.");

    public readonly hintLabel = input(
        "Drag a widget by its header to move it, or its bottom-right corner to resize it.",
    );

    public readonly newPageTitle = input("New page");

    public readonly settingsLabel = input("Widget settings");

    public readonly editDataLabel = input("Edit data");

    public readonly removeWidgetLabel = input("Remove widget");

    public readonly widgetTitleLabel = input("Widget title");

    public readonly widgetTitleHint = input("Leave empty to drop the header.");

    public readonly doneLabel = input("Done");

    public readonly editing = model(false);

    /**
     * Active workspace page id. Hosts can two-way bind this to `?page=` (see
     * `bindWorkspacePageQuery`) so browser history and shared links restore the tab.
     */
    public readonly activePageId = model<string | null>(null);

    public readonly save = output<WidgetWorkspace>();

    protected readonly pickerOpen = signal(false);
    protected readonly configuringId = signal<string | null>(null);

    protected readonly defs = computed(() => this.registry.widgetDefs());
    protected readonly settingsDefs = computed(() => this.registry.settingsDefs());

    protected readonly view = computed(() => this.draft() ?? this.workspace());

    /** Undefined only while a workspace holds no page at all. */
    protected readonly activePage = computed<WidgetPage | undefined>(() => {
        const pages = this.view().pages;
        const id = this.activePageId();
        return pages.find((page) => page.id === id) ?? pages[0];
    });

    protected readonly usedTypes = computed(() =>
        this.view().pages.flatMap((page) => page.widgets.map((widget) => widget.type)),
    );

    protected readonly configuring = computed<{ widget: WidgetInstance; entry: WidgetCatalogEntry } | null>(() => {
        const id = this.configuringId();
        const widget = this.activePage()?.widgets.find((item) => item.id === id);
        const entry = widget ? findCatalogEntry(this.catalog(), widget.type) : undefined;
        return widget && entry ? { widget, entry } : null;
    });

    protected readonly previewActive = computed(() => this.sampleData());

    private readonly registry = inject(WidgetDefRegistry);

    private readonly draft = signal<WidgetWorkspace | null>(null);

    private previousEditing = false;
    private previousCommitted: WidgetWorkspace | null = null;

    public constructor() {
        effect(() => {
            const editing = this.editing();
            const committed = this.workspace();

            untracked(() => {
                const enteringEdit = editing && !this.previousEditing;
                const rebased = committed !== this.previousCommitted;
                this.previousEditing = editing;
                this.previousCommitted = committed;

                this.pickerOpen.set(false);
                this.configuringId.set(null);

                // Switching to edit mode adopts what the gear already changed. Branching from
                // the committed workspace here is what used to drop those changes silently.
                if (enteringEdit && !rebased) {
                    this.draft.set(this.draft() ?? cloneWorkspace(committed));
                    return;
                }

                this.draft.set(editing ? cloneWorkspace(committed) : null);
            });
        });

        effect(() => {
            const pages = this.view().pages;
            untracked(() => {
                if (!pages.some((page) => page.id === this.activePageId())) {
                    this.activePageId.set(pages[0]?.id ?? null);
                }
            });
        });
    }

    protected onPositions(positions: WidgetPosition[]): void {
        // Dragging is disabled outside edit mode, so anything reported there is gridster
        // reflowing on its own and must not end up in a quick-config draft.
        if (this.editing()) {
            this.mutate((current, pageId) => applyPositions(current, pageId, positions));
        }
    }

    protected onSelectPage(id: string): void {
        // Leaving the page hides the settings modal, so commit before it disappears.
        this.onCloseSettings();
        this.activePageId.set(id);
    }

    protected onAddPage(): void {
        const current = this.draft();
        if (!current) {
            return;
        }

        const next = addPage(current, this.newPageTitle());
        this.draft.set(next);
        this.activePageId.set(next.pages[next.pages.length - 1].id);
    }

    protected onRenamePage(event: WidgetPageRename): void {
        this.mutate((current) => renamePage(current, event.id, event.title));
    }

    protected onRemovePage(id: string): void {
        this.mutate((current) => removePage(current, id));
    }

    protected onMovePage(event: WidgetPageMove): void {
        this.mutate((current) => movePage(current, event.id, event.offset));
    }

    protected onPageVisibility(event: WidgetPageVisibilityChange): void {
        this.mutate((current) => setPageVisibility(current, event.id, event.visibility));
    }

    protected onPickWidget(type: string): void {
        const entry = findCatalogEntry(this.catalog(), type);
        if (!entry) {
            return;
        }

        this.mutate((current, pageId) =>
            addWidget(current, pageId, {
                type,
                cols: entry.cols,
                rows: entry.rows,
                settings: { ...entry.defaultSettings },
            }),
        );
        this.pickerOpen.set(false);
    }

    protected onRemoveWidget(widgetId: string): void {
        if (this.configuringId() === widgetId) {
            this.configuringId.set(null);
        }
        this.mutate((current, pageId) => removeWidget(current, pageId, widgetId));
    }

    protected settingsTemplateFor(type: string): TemplateRef<WidgetTemplateContext> | null {
        return this.settingsDefs().find((def) => def.type() === type)?.template ?? null;
    }

    /** Outside edit mode the gear works on its own draft, committed when the panel closes. */
    protected onConfigure(widgetId: string): void {
        if (this.configuringId() === widgetId) {
            this.configuringId.set(null);
            if (!this.editing()) {
                this.draft.set(null);
            }
            return;
        }

        if (!this.draft()) {
            this.draft.set(cloneWorkspace(this.workspace()));
        }
        this.configuringId.set(widgetId);
    }

    /**
     * Persists what the gear changed outside edit mode. Whether there is something to save is
     * read off the draft itself: a flag raised on edit would not survive the committed
     * workspace being recreated, which silently dropped the changes.
     */
    protected onCloseSettings(): void {
        this.configuringId.set(null);
        this.persistDraftOutsideEdit();
    }

    protected onSettingsChange(settings: WidgetSettings): void {
        const widgetId = this.configuringId();
        if (!widgetId) {
            return;
        }

        this.mutate((current, pageId) => updateWidgetSettings(current, pageId, widgetId, settings));
    }

    /** In-place editors that write instance settings (built-in links) persist the same way as the gear. */
    protected onWidgetSettingsFromGrid(event: { id: string; settings: WidgetSettings }): void {
        if (!this.draft()) {
            this.draft.set(cloneWorkspace(this.workspace()));
        }

        this.mutate((current, pageId) => updateWidgetSettings(current, pageId, event.id, event.settings));
        this.persistDraftOutsideEdit();
    }

    protected onCancel(): void {
        this.draft.set(null);
    }

    protected onSave(): void {
        const current = this.draft();
        if (current) {
            this.save.emit(normalizeWorkspace(current, this.columns()));
        }
    }

    private persistDraftOutsideEdit(): void {
        const current = this.draft();
        if (this.editing() || !current) {
            return;
        }

        const next = normalizeWorkspace(current, this.columns());
        if (serializeWorkspace(next) === serializeWorkspace(this.workspace())) {
            this.draft.set(null);
            return;
        }

        this.save.emit(next);
    }

    private mutate(project: (current: WidgetWorkspace, pageId: string) => WidgetWorkspace): void {
        const current = this.draft();
        const pageId = this.activePage()?.id;
        if (!current || !pageId || !findPage(current, pageId)) {
            return;
        }

        this.draft.set(project(current, pageId));
    }
}
