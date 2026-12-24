import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from "@angular/core";
import { ModalComponent } from "../modal/modal.component";
import { CONDUCT_LABELS } from "./conduct-labels.token";
import { ConductReason } from "./conduct-reason.model";
import { CONDUCT_RULES, ConductRule } from "./conduct-rule.model";

const MIN_REMOVAL_LENGTH = 3;

let nextId = 0;

/**
 * Asks which rule a content breaks, before a report or before a moderator deletes it. The author of a deleted content
 * reads the rule and the explanation.
 */
@Component({
    selector: "gc-conduct-dialog",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ModalComponent],
    templateUrl: "./conduct-dialog.component.html",
    styleUrl: "./conduct-dialog.component.scss",
})
export class ConductDialogComponent {
    public readonly open = input(false);

    public readonly purpose = input<"report" | "removal">("report");

    /** Content in question, shown above the form. */
    public readonly quote = input("");

    /** Shortest accepted text. A removal always needs an explanation. */
    public readonly minLength = input(0);

    public readonly maxLength = input(500);

    public readonly busy = input(false);

    public readonly confirmed = output<ConductReason>();

    public readonly dismissed = output<void>();

    protected readonly labels = inject(CONDUCT_LABELS);
    protected readonly rules = CONDUCT_RULES;
    protected readonly id = `gc-conduct-${nextId++}`;
    protected readonly rule = signal<ConductRule | null>(null);
    protected readonly text = signal("");
    protected readonly copy = computed(() => this.labels[this.purpose()]);
    protected readonly canSubmit = computed(() => {
        const needed = Math.max(this.minLength(), this.purpose() === "removal" ? MIN_REMOVAL_LENGTH : 0);
        return !this.busy() && this.rule() !== null && this.text().trim().length >= needed;
    });

    public constructor() {
        effect(() => {
            if (this.open()) {
                this.rule.set(null);
                this.text.set("");
            }
        });
    }

    protected onText(event: Event): void {
        this.text.set((event.target as HTMLTextAreaElement).value);
    }

    protected submit(event: Event): void {
        event.preventDefault();
        const rule = this.rule();
        if (rule && this.canSubmit()) {
            this.confirmed.emit({ rule, text: this.text().trim() });
        }
    }
}
