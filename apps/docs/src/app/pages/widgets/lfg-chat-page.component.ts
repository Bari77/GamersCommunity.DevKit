import { ChangeDetectionStrategy, Component } from "@angular/core";
import { ApiTableComponent } from "../../shared/api-table.component";
import { ApiRow } from "../../shared/api-row.model";
import { CodeBlockComponent } from "../../shared/code-block.component";
import { PageComponent } from "../../shared/page.component";

@Component({
    selector: "gcd-lfg-chat-page",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [PageComponent, ApiTableComponent, CodeBlockComponent],
    templateUrl: "./lfg-chat-page.component.html",
    styleUrl: "./lfg-chat-page.component.scss",
})
export class LfgChatPageComponent {
    protected readonly usageSnippet = `<gc-lfg-chat
    [title]="title()"
    [messages]="store.viewMessages()"
    [loading]="store.waiting()"
    [hasMore]="store.hasMore()"
    [isLive]="realtime.isLive()"
    [composerState]="store.composerState()"
    [labels]="labels"
    (send)="store.send($event)"
    (requestOlder)="store.loadOlder()"
    (selectPoster)="store.selectPoster($event)"
>
    <ng-template gcLfgChatLeading let-message>…</ng-template>
    <app-create-sheet-wall gcLfgChatNeedsSheet variant="inline" [message]="sheetWallMessage" />
</gc-lfg-chat>`;

    protected readonly storeSnippet = `@Injectable()
export class LfgChatStore extends GcLfgChatStore<LfgMessage, CreateLfgMessageRequestDto> {
    protected readonly ads = inject(LfgChatService);
    protected readonly realtime = inject(LfgRealtimeService);
    protected readonly groupKind = "team";

    protected listPosters(): Promise<LfgChatPosterOption[]> { … }
    protected createRequest(body: string, teamPublicId: string | null): CreateLfgMessageRequestDto { … }
    protected present(ad: LfgMessage): Pick<LfgChatMessage, "avatarUrl" | "senderLink"> { … }
}`;

    protected readonly typesSnippet = `export type LfgChatComposerState =
  | 'muted' | 'noPoster' | 'cooldown' | 'ready'
  | 'pickPoster' | 'needsSheet' | 'login' | 'hidden';

export interface LfgChatMessage {
  publicId: string;
  body: string;
  creationDate: Date;
  handleLabel: string;
  initial: string;
  isMine: boolean;
  isDeleted?: boolean;
  isReported?: boolean;
  avatarUrl?: string | null;
  metaParts?: string[];
  senderLink?: unknown[] | null;
  context?: unknown;
}`;

    protected readonly inputs: ApiRow[] = [
        { name: "title", type: "string", default: "required", description: "Titre du panneau." },
        { name: "messages", type: "LfgChatMessage[]", default: "required", description: "Fil ordonné." },
        { name: "loading", type: "boolean", default: "false", description: "Squelette initial." },
        { name: "loadingOlder", type: "boolean", default: "false", description: "Hint « loading older »." },
        { name: "hasMore", type: "boolean", default: "false", description: "Autorise requestOlder au scroll haut." },
        { name: "isLive", type: "boolean", default: "false", description: "Pastille Live." },
        { name: "offlineMessage", type: "string | null", default: "null", description: "Bandeau offline." },
        {
            name: "offlineConnecting",
            type: "boolean",
            default: "false",
            description: "Style « connecting » du bandeau.",
        },
        {
            name: "composerState",
            type: "LfgChatComposerState",
            default: "'hidden'",
            description: "Quel pied de panneau afficher.",
        },
        { name: "cooldownSeconds", type: "number", default: "0", description: "Compteur si cooldown." },
        {
            name: "showPosterPicker",
            type: "boolean",
            default: "false",
            description: "Sélecteur équipe/guilde si plusieurs options.",
        },
        {
            name: "posterOptions",
            type: "LfgChatPosterOption[]",
            default: "[]",
            description: "Options du sélecteur.",
        },
        {
            name: "selectedPosterId",
            type: "string | null",
            default: "null",
            description: "Option sélectionnée.",
        },
        {
            name: "canDelete",
            type: "boolean",
            default: "false",
            description: "Supprimer dans le menu de chaque message.",
        },
        {
            name: "canDeleteOwn",
            type: "boolean",
            default: "false",
            description: "Supprimer dans le menu de ses propres messages.",
        },
        {
            name: "canReport",
            type: "boolean",
            default: "false",
            description: "Signaler dans le menu des messages des autres.",
        },
        {
            name: "askReason",
            type: "boolean",
            default: "false",
            description:
                "Demande la règle enfreinte avant un signalement ou la suppression du message d'un autre. Exige un jeu sur Core 10.17.",
        },
        {
            name: "draft",
            type: "string",
            default: "''",
            description: "Texte remis dans le composer, par exemple un message refusé.",
        },
        {
            name: "labels",
            type: "Partial<LfgChatLabels>",
            default: "{}",
            description: "Surcharge i18n des textes du shell.",
        },
    ];

    protected readonly outputs: ApiRow[] = [
        { name: "send", type: "string", description: "Corps du message à publier." },
        { name: "requestOlder", type: "void", description: "Charger la page précédente." },
        { name: "selectPoster", type: "string", description: "publicId choisi dans le picker." },
        { name: "removeClick", type: "LfgChatMessage", description: "Suppression confirmée d’un message." },
        { name: "reportClick", type: "LfgChatMessage", description: "Signalement confirmé d’un message." },
        { name: "removeDecision", type: "LfgChatDecision", description: "Remplace removeClick avec askReason." },
        { name: "reportDecision", type: "LfgChatDecision", description: "Remplace reportClick avec askReason." },
    ];
}
