import { Type } from "@angular/core";
import { gameWorkspaceRegistry } from "./widget-catalog";

export const gameWorkspaceEditorRegistry = {
    ...gameWorkspaceRegistry,
    loadTemplateHost: (): Promise<Type<unknown>> =>
        import("./widget-template-host.component").then((module) => module.WidgetTemplateHostComponent),
};
