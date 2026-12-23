import { ChangeDetectionStrategy, Component } from "@angular/core";
import { ApiTableComponent } from "../../shared/api-table.component";
import { ApiRow } from "../../shared/api-row.model";
import { CodeBlockComponent } from "../../shared/code-block.component";
import { PageComponent } from "../../shared/page.component";

@Component({
    selector: "gcd-player-sheet-page",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [PageComponent, ApiTableComponent, CodeBlockComponent],
    templateUrl: "./player-sheet-page.component.html",
    styleUrl: "./player-sheet-page.component.scss",
})
export class PlayerSheetPageComponent {
    protected readonly usageSnippet = `<gc-player-sheet
    [publicId]="publicId()"
    [api]="players"
    [catalog]="catalog"
    [defaultLayout]="defaultLayout"
    [columns]="columns"
    [rowHeight]="rowHeight"
    [pageVisibilityOptions]="pageVisibilityOptions"
    [labels]="labels"
>
    <ng-template
        [gcPlayerSheetWidgets]="players"
        let-player
        let-isOwner="isOwner"
        let-editing="editing"
        let-savingField="savingField"
        let-saveField="saveField"
        let-reload="reload"
    >
        <app-widget-template-host [player]="player" (saveField)="saveField($event)" />
    </ng-template>
</gc-player-sheet>`;

    protected readonly stylesSnippet = `:host {
    --gc-player-hero-glow: rgba(200, 170, 110, 0.28);
    --gc-widget-accent: #c8aa6e;
    --gc-widget-editing-border: rgba(200, 170, 110, 0.55);
}`;

    protected readonly inputs: ApiRow[] = [
        { name: "publicId", type: "string", default: "required", description: "Fiche à afficher." },
        {
            name: "api",
            type: "PlayerSheetApi",
            default: "required",
            description: "getByPublicId et update ; en général le PlayersService du jeu.",
        },
        { name: "catalog", type: "WidgetCatalog", default: "required", description: "Widgets proposés." },
        {
            name: "defaultLayout",
            type: "WidgetWorkspace",
            default: "required",
            description: "Disposition d'une fiche jamais personnalisée.",
        },
        { name: "columns", type: "number", default: "12", description: "Colonnes de la grille." },
        { name: "rowHeight", type: "number", default: "90", description: "Hauteur d'une ligne, en pixels." },
        {
            name: "pageVisibilityOptions",
            type: "WidgetPageVisibilityOption[]",
            default: "[]",
            description: "Choix « qui peut voir cette page ».",
        },
        { name: "labels", type: "Partial<PlayerSheetLabels>", default: "{}", description: "Libellés traduits du jeu." },
    ];

    protected readonly context: ApiRow[] = [
        { name: "$implicit", type: "TSheet", description: "La fiche chargée." },
        { name: "isOwner", type: "boolean", description: "Le visiteur regarde sa propre fiche." },
        { name: "editing", type: "boolean", description: "La disposition est en cours de modification." },
        { name: "savingField", type: "boolean", description: "Un champ est en cours d'enregistrement." },
        { name: "saveField", type: "(patch: TPatch) => void", description: "Enregistre les champs du patch." },
        { name: "reload", type: "() => void", description: "Recharge la fiche sans vider l'écran." },
    ];
}
