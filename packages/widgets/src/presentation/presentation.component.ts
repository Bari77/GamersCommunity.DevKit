import { Component, computed, effect, input, output, signal, untracked } from "@angular/core";
import { isRichHtmlBlank, RichContentComponent, RichEditorComponent } from "@gamerscommunity-dev/gc-ui";
import { NbButtonModule } from "@nebular/theme";
import { PresentationLabels } from "./presentation-labels.model";

export const DEFAULT_PRESENTATION_LABELS: PresentationLabels = {
    empty: "Nothing written yet.",
    placeholder: "Tell others about yourself…",
    cancel: "Cancel",
    save: "Save",
};

/** Rich text shown in a sheet widget, which its owner edits in place from the widget chrome. */
@Component({
    standalone: true,
    selector: "gc-presentation",
    imports: [RichContentComponent, RichEditorComponent, NbButtonModule],
    templateUrl: "./presentation.component.html",
    styleUrl: "./presentation.component.scss",
})
export class PresentationComponent {
    public readonly text = input<string | null>(null);
    public readonly editing = input(false);
    public readonly saving = input(false);
    public readonly labels = input<Partial<PresentationLabels>>({});

    /** Empty text is sent as null, the only way to clear the presentation. */
    public readonly save = output<string | null>();
    public readonly cancel = output<void>();

    protected readonly resolvedLabels = computed<PresentationLabels>(() => ({
        ...DEFAULT_PRESENTATION_LABELS,
        ...this.labels(),
    }));
    protected readonly draft = signal("");

    public constructor() {
        effect(() => {
            const editing = this.editing();
            untracked(() => {
                if (editing) {
                    this.draft.set(this.text() ?? "");
                }
            });
        });
    }

    protected submit(): void {
        const draft = this.draft();
        this.save.emit(isRichHtmlBlank(draft) ? null : draft);
        this.cancel.emit();
    }
}
