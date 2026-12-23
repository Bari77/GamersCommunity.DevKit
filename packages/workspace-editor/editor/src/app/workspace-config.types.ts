import { WidgetCatalog, WidgetWorkspace } from "@gamerscommunity-dev/gc-widgets";

export interface WorkspaceConfigResponse {
    layout: WidgetWorkspace;
    catalog: WidgetCatalog;
    columns: number;
    rowHeight: number;
    layoutPath: string;
    target: string;
}
