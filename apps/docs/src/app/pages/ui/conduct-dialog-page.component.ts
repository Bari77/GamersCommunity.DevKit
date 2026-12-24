import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { ConductDialogComponent, ConductReason } from "@gamerscommunity-dev/gc-ui";
import { ApiTableComponent } from "../../shared/api-table.component";
import { ApiRow } from "../../shared/api-row.model";
import { CodeBlockComponent } from "../../shared/code-block.component";
import { DemoComponent } from "../../shared/demo.component";
import { PageComponent } from "../../shared/page.component";

@Component({
    selector: "gcd-conduct-dialog-page",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [PageComponent, DemoComponent, ApiTableComponent, CodeBlockComponent, ConductDialogComponent],
    templateUrl: "./conduct-dialog-page.component.html",
    styleUrl: "./conduct-dialog-page.component.scss",
})
export class ConductDialogPageComponent {
    protected readonly purpose = signal<"report" | "removal" | null>(null);
    protected readonly answer = signal("aucune");

    protected readonly html = `<gc-conduct-dialog
    purpose="removal"
    [open]="asked() !== null"
    [quote]="asked()?.body ?? ''"
    (confirmed)="remove($event)"
    (dismissed)="asked.set(null)"
/>`;

    protected readonly labelsSnippet = `providers: [{ provide: CONDUCT_LABELS, useValue: conductLabels }]`;

    protected readonly inputs: ApiRow[] = [
        { name: "open", type: "boolean", default: "false", description: "Pilote l'affichage." },
        {
            name: "purpose",
            type: "'report' | 'removal'",
            default: "'report'",
            description: "Choisit les textes. Une suppression exige une explication.",
        },
        { name: "quote", type: "string", default: "''", description: "Contenu concerné, masqué si vide." },
        { name: "minLength", type: "number", default: "0", description: "Longueur minimale du texte." },
        { name: "maxLength", type: "number", default: "500", description: "Longueur maximale du texte." },
        { name: "busy", type: "boolean", default: "false", description: "Bloque le formulaire pendant l'envoi." },
    ];

    protected readonly outputs: ApiRow[] = [
        { name: "confirmed", type: "ConductReason", description: "Règle choisie et texte saisi." },
        { name: "dismissed", type: "void", description: "Annulation, clic sur le fond ou Échap." },
    ];

    protected confirm(reason: ConductReason): void {
        this.answer.set(`${reason.rule} ${reason.text}`.trim());
        this.purpose.set(null);
    }
}
