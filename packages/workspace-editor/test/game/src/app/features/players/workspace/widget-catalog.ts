import { WidgetCatalog } from "@gamerscommunity-dev/gc-widgets";
import { GRID_COLUMNS } from "@shared/grid";

export const gameWorkspaceRegistry = {
    catalog: [
        { type: "items", label: $localize`:@@items:Items`, cols: 6, rows: 4, unique: true },
        { type: "notes", label: "Notes", cols: 6, rows: 3, fields: [{ key: "body", type: "textarea", label: "Text" }] },
    ] satisfies WidgetCatalog,
    columns: GRID_COLUMNS,
    rowHeight: 90,
};
