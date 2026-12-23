import { PlayerHeroLabels } from "../player-hero/player-hero-labels.model";

export interface PlayerSheetLabels {
    hero: Partial<PlayerHeroLabels>;
    notFound: string;
    layoutSaveFailed: string;
    fieldSaveFailed: string;
    pages: string;
    pageVisibility: string;
    addPage: string;
    removePage: string;
    moveUp: string;
    moveDown: string;
    emptyPage: string;
    newPageTitle: string;
    addWidget: string;
    removeWidget: string;
    widgetSettings: string;
    widgetTitle: string;
    widgetTitleHint: string;
    editData: string;
    edit: string;
    cancel: string;
    save: string;
    done: string;
    hint: string;
}
